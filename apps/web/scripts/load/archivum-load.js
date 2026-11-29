// Prueba de carga de Archivum con k6 (https://k6.io).
//
// Simula muchas personas a la vez en dos grupos:
//   publico   visitantes sin cuenta: portada, blog, login, sitemap.
//   app       usuarios con sesión leyendo sus datos (lo que hace el Panel y la
//             Biblioteca): documentos, facturas, clientes y productos, contra
//             Supabase con el token de una cuenta de pruebas.
//
// SOLO LECTURAS. No crea facturas ni nada: una factura emitida es inalterable
// y va a la cadena VERI*FACTU, así que nunca se prueba la emisión contra
// producción.
//
// Uso (ver README.md de esta carpeta):
//   k6 run scripts/load/archivum-load.js
//   k6 run -e PERFIL=medio scripts/load/archivum-load.js
//   k6 run -e SUPABASE_URL=... -e SUPABASE_ANON_KEY=... \
//          -e TEST_EMAIL=... -e TEST_PASSWORD=... scripts/load/archivum-load.js

import http from 'k6/http'
import { check, group, sleep } from 'k6'

const BASE = (__ENV.BASE_URL || 'https://www.archivum.es').replace(/\/+$/, '')
const SUPABASE_URL = (__ENV.SUPABASE_URL || '').replace(/\/+$/, '')
const ANON_KEY = __ENV.SUPABASE_ANON_KEY || ''
const TEST_EMAIL = __ENV.TEST_EMAIL || ''
const TEST_PASSWORD = __ENV.TEST_PASSWORD || ''
const WITH_APP = !!(SUPABASE_URL && ANON_KEY && TEST_EMAIL && TEST_PASSWORD)

// Cuántas personas simultáneas. Empieza por «suave».
const PERFILES = {
  suave: { publico: 20, app: 10, duracion: '2m' },
  medio: { publico: 60, app: 30, duracion: '3m' },
  fuerte: { publico: 150, app: 75, duracion: '5m' },
}
const P = PERFILES[__ENV.PERFIL || 'suave'] || PERFILES.suave

function rampa(vus) {
  return [
    { duration: '30s', target: vus },   // van llegando
    { duration: P.duracion, target: vus }, // se mantienen
    { duration: '20s', target: 0 },     // se van
  ]
}

const scenarios = {
  publico: { executor: 'ramping-vus', exec: 'publico', startVUs: 0, stages: rampa(P.publico), gracefulRampDown: '10s' },
}
if (WITH_APP) {
  scenarios.app = { executor: 'ramping-vus', exec: 'app', startVUs: 0, stages: rampa(P.app), gracefulRampDown: '10s' }
}

export const options = {
  scenarios,
  thresholds: {
    // El 95 % de las respuestas en menos de 1,5 s, y menos del 1 % de errores.
    'http_req_duration{grupo:publico}': ['p(95)<1500'],
    'http_req_duration{grupo:app}': ['p(95)<1500'],
    http_req_failed: ['rate<0.01'],
  },
}

// Se inicia sesión UNA sola vez y todos los usuarios virtuales comparten el
// token: Archivum permite una sesión por cuenta, y entrar cien veces seguidas
// cerraría las anteriores (y Supabase Auth lo limitaría).
export function setup() {
  if (!WITH_APP) {
    console.log('Solo parte pública: faltan SUPABASE_URL / SUPABASE_ANON_KEY / TEST_EMAIL / TEST_PASSWORD.')
    return {}
  }
  const res = http.post(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    { headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' } },
  )
  if (res.status !== 200) throw new Error(`No se pudo iniciar sesión con la cuenta de pruebas (${res.status}): ${res.body}`)
  const token = res.json('access_token')

  const prof = http.get(`${SUPABASE_URL}/rest/v1/profiles?select=current_org_id&limit=1`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
  })
  const orgId = prof.json('0.current_org_id')
  if (!orgId) throw new Error('La cuenta de pruebas no tiene organización.')
  return { token, orgId }
}

export function publico() {
  group('publico', () => {
    const tags = { grupo: 'publico' }
    for (const path of ['/', '/blog', '/auth/login', '/sitemap.xml']) {
      const r = http.get(`${BASE}${path}`, { tags: { ...tags, pagina: path } })
      check(r, { [`${path} responde 200`]: (x) => x.status === 200 })
      sleep(1 + Math.random() * 2) // una persona no hace clic cada milisegundo
    }
  })
}

export function app(data) {
  const headers = { apikey: ANON_KEY, Authorization: `Bearer ${data.token}` }
  const tags = { grupo: 'app' }
  const org = `organization_id=eq.${data.orgId}`
  const consultas = {
    documentos: `/rest/v1/documents?select=*,company:companies(name,cif)&${org}&order=created_at.desc`,
    facturas: `/rest/v1/invoices?select=*&${org}&order=issue_date.desc&limit=100`,
    clientes: `/rest/v1/companies?select=*&${org}&order=name.asc`,
    productos: `/rest/v1/products?select=*&${org}&order=name.asc`,
  }
  group('app', () => {
    for (const [nombre, q] of Object.entries(consultas)) {
      const r = http.get(`${SUPABASE_URL}${q}`, { headers, tags: { ...tags, consulta: nombre } })
      check(r, { [`${nombre} responde 200`]: (x) => x.status === 200 })
    }
    sleep(2 + Math.random() * 3)
  })
}
