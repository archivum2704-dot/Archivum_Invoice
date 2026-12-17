/**
 * Deja una cuenta de Stripe lista para cobrar las suscripciones de Archivum.
 *
 *   STRIPE_SECRET_KEY=sk_test_… npx tsx scripts/stripe/setup.ts            # ensayo: solo dice qué falta
 *   STRIPE_SECRET_KEY=sk_test_… npx tsx scripts/stripe/setup.ts --apply    # crea lo que falta (modo de pruebas)
 *   STRIPE_SECRET_KEY=sk_live_… npx tsx scripts/stripe/setup.ts --apply --live   # igual, en real
 *
 * Qué revisa (y crea con --apply, sin tocar nada que ya exista):
 *   1. Un producto y un precio por cada lookup key de PRICES (lib/stripe.ts), con
 *      los importes de lib/pricing.ts, en euros y sin IVA. Si ya existe un precio
 *      con esa lookup key pero otro importe, lo avisa y NO lo cambia: en Stripe
 *      un precio no se edita, se crea otro y se le pasa la lookup key
 *      (--move-lookup-keys), y eso conviene decidirlo a mano.
 *   2. El TaxRate del IVA del 21 % (el mismo que busca lib/stripe-tax.ts).
 *   3. El webhook hacia /api/billing/webhook con los eventos que trata la ruta.
 *      Stripe enseña su secreto solo al crearlo: se imprime una vez para
 *      ponerlo en Vercel como STRIPE_WEBHOOK_SECRET.
 *   4. Una configuración del portal de cliente (cambiar de plan, cancelar al
 *      final del periodo, tarjeta y facturas). Se imprime su id para ponerlo en
 *      Vercel como STRIPE_PORTAL_CONFIGURATION_ID.
 *
 * Los extras antiguos (archivum_extra_companies_monthly) ya no se venden y no
 * se crean.
 */
import Stripe from 'stripe'
import { PRICES } from '@/lib/stripe'
import { PLANS, ADDONS } from '@/lib/pricing'

const args = new Set(process.argv.slice(2))
const APPLY = args.has('--apply')
const LIVE = args.has('--live')
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.archivum.es').replace(/\/$/, '')

const key = process.env.STRIPE_SECRET_KEY
if (!key) {
  console.error('Falta STRIPE_SECRET_KEY.')
  process.exit(1)
}
const isLiveKey = key.startsWith('sk_live_') || key.startsWith('rk_live_')
if (isLiveKey && !LIVE) {
  console.error('La clave es de modo real (live). Para usarla hay que añadir --live a propósito.')
  process.exit(1)
}
if (!isLiveKey && LIVE) {
  console.error('--live con una clave de pruebas: quita --live o usa la clave real.')
  process.exit(1)
}

const stripe = new Stripe(key, { apiVersion: '2026-04-22.dahlia' as any })

/** Eventos que trata app/api/billing/webhook/route.ts. */
const WEBHOOK_EVENTS: Parameters<typeof stripe.webhookEndpoints.create>[0]['enabled_events'] = [
  'checkout.session.completed',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.payment_succeeded',
  'invoice.payment_failed',
  'invoice.payment_action_required',
]

type WantedPrice = {
  lookupKey: string
  product: string
  description: string
  euros: number
  recurring: boolean
}

const cents = (euros: number) => Math.round(euros * 100)

const WANTED: WantedPrice[] = [
  { lookupKey: PRICES.basico,   product: `Archivum ${PLANS.basico.name}`,   description: PLANS.basico.description,   euros: PLANS.basico.price,   recurring: true },
  { lookupKey: PRICES.starter,  product: `Archivum ${PLANS.starter.name}`,  description: PLANS.starter.description,  euros: PLANS.starter.price,  recurring: true },
  { lookupKey: PRICES.business, product: `Archivum ${PLANS.business.name}`, description: PLANS.business.description, euros: PLANS.business.price, recurring: true },
  { lookupKey: PRICES.pro,      product: `Archivum ${PLANS.pro.name}`,      description: PLANS.pro.description,      euros: PLANS.pro.price,      recurring: true },
  { lookupKey: PRICES.extraUsers, product: ADDONS.extraUser.label, description: ADDONS.extraUser.sublabel, euros: ADDONS.extraUser.price, recurring: true },
  { lookupKey: PRICES.extraDocs,  product: ADDONS.extraDocs.label, description: ADDONS.extraDocs.sublabel, euros: ADDONS.extraDocs.price, recurring: false },
]

let pending = 0
let problems = 0
const todo = (msg: string) => { pending++; console.log(`  FALTA  ${msg}`) }
const ok = (msg: string) => console.log(`  OK     ${msg}`)
const warn = (msg: string) => { problems++; console.log(`  OJO    ${msg}`) }

async function checkPrices(): Promise<Map<string, string>> {
  console.log('\n1. Productos y precios')
  const byKey = new Map<string, string>()
  const found = await stripe.prices.list({ lookup_keys: WANTED.map(w => w.lookupKey), limit: 100, expand: ['data.product'] })

  for (const w of WANTED) {
    const price = found.data.find(p => p.lookup_key === w.lookupKey)
    if (price) {
      byKey.set(w.lookupKey, price.id)
      const badAmount = price.unit_amount !== cents(w.euros) || price.currency !== 'eur'
      const badType = w.recurring ? price.type !== 'recurring' || price.recurring?.interval !== 'month' : price.type !== 'one_time'
      if (!price.active) warn(`${w.lookupKey}: el precio ${price.id} está archivado`)
      else if (badAmount || badType) {
        warn(`${w.lookupKey}: ${price.id} cobra ${(price.unit_amount ?? 0) / 100} ${price.currency}` +
          ` ${price.type === 'recurring' ? '/' + price.recurring?.interval : 'una vez'};` +
          ` lib/pricing.ts dice ${w.euros} eur ${w.recurring ? '/month' : 'una vez'}. No se cambia solo.`)
      } else ok(`${w.lookupKey} → ${price.id} (${w.euros} € ${w.recurring ? 'al mes' : 'pago único'})`)
      continue
    }

    todo(`${w.lookupKey} (${w.euros} € ${w.recurring ? 'al mes' : 'pago único'})`)
    if (!APPLY) continue
    const product = await stripe.products.create({
      name: w.product,
      description: w.description,
      metadata: { archivum_lookup_key: w.lookupKey },
    })
    const created = await stripe.prices.create({
      product: product.id,
      currency: 'eur',
      unit_amount: cents(w.euros),
      lookup_key: w.lookupKey,
      tax_behavior: 'exclusive', // el IVA se suma aparte (lib/stripe-tax.ts)
      ...(w.recurring && { recurring: { interval: 'month' as const } }),
      metadata: { archivum_lookup_key: w.lookupKey },
    })
    byKey.set(w.lookupKey, created.id)
    console.log(`         creado ${created.id}`)
  }
  return byKey
}

async function checkTaxRate() {
  console.log('\n2. IVA del 21 %')
  if (process.env.STRIPE_IVA_TAX_RATE_ID) {
    const rate = await stripe.taxRates.retrieve(process.env.STRIPE_IVA_TAX_RATE_ID)
    if (rate.active && rate.percentage === 21 && !rate.inclusive) ok(`STRIPE_IVA_TAX_RATE_ID → ${rate.id}`)
    else warn(`STRIPE_IVA_TAX_RATE_ID (${rate.id}) no es un 21 % activo y sin incluir`)
    return
  }
  for await (const rate of stripe.taxRates.list({ active: true, limit: 100 })) {
    if (rate.metadata?.archivum_iva_21 === '1' && rate.percentage === 21 && !rate.inclusive) {
      ok(`TaxRate ${rate.id}`)
      return
    }
  }
  todo('TaxRate del IVA (también se crea solo en el primer cobro)')
  if (!APPLY) return
  const created = await stripe.taxRates.create({
    display_name: 'IVA',
    description: 'IVA 21 % (Archivum)',
    percentage: 21,
    inclusive: false,
    country: 'ES',
    jurisdiction: 'ES',
    tax_type: 'vat',
    metadata: { archivum_iva_21: '1' },
  })
  console.log(`         creado ${created.id}`)
}

async function checkWebhook() {
  console.log('\n3. Webhook')
  const url = `${APP_URL}/api/billing/webhook`
  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 })
  const mine = endpoints.data.filter(e => e.url === url)
  if (mine.length > 1) warn(`hay ${mine.length} webhooks a ${url}: cada evento llegaría repetido (la ruta lo tolera, pero sobran)`)
  const ep = mine[0]
  if (ep) {
    const missing = WEBHOOK_EVENTS.filter(ev => !ep.enabled_events.includes(ev) && !ep.enabled_events.includes('*'))
    if (ep.status !== 'enabled') warn(`${ep.id} a ${url} está desactivado`)
    else if (missing.length) warn(`${ep.id} no recibe: ${missing.join(', ')}`)
    else ok(`${ep.id} → ${url}`)
    console.log('         (su secreto no se puede volver a leer por la API: si en Vercel no está STRIPE_WEBHOOK_SECRET, cópialo del panel de Stripe)')
    return
  }
  todo(`webhook a ${url}`)
  if (!APPLY) return
  const created = await stripe.webhookEndpoints.create({
    url,
    enabled_events: WEBHOOK_EVENTS,
    description: 'Archivum: suscripciones',
  })
  console.log(`         creado ${created.id}`)
  console.log(`         STRIPE_WEBHOOK_SECRET=${created.secret}   ← ponerlo en Vercel (${LIVE ? 'Production' : 'Preview/Development'}) y redesplegar`)
}

async function checkPortal(prices: Map<string, string>) {
  console.log('\n4. Portal de cliente')
  const id = process.env.STRIPE_PORTAL_CONFIGURATION_ID
  if (id) {
    const conf = await stripe.billingPortal.configurations.retrieve(id)
    if (conf.active) ok(`STRIPE_PORTAL_CONFIGURATION_ID → ${conf.id}`)
    else warn(`STRIPE_PORTAL_CONFIGURATION_ID (${conf.id}) está desactivada`)
    return
  }
  const planPrices = [PRICES.basico, PRICES.starter, PRICES.business, PRICES.pro].map(k => prices.get(k)).filter(Boolean) as string[]
  todo('configuración del portal (cambiar de plan, cancelar, tarjeta, facturas)')
  if (!APPLY) return
  if (planPrices.length < 4) {
    warn('no se crea el portal: faltan precios de los planes')
    return
  }
  // Los cuatro planes van en un mismo producto del portal cada uno.
  const products = await Promise.all(planPrices.map(p => stripe.prices.retrieve(p)))
  const conf = await stripe.billingPortal.configurations.create({
    business_profile: {
      headline: 'Archivum: gestiona tu suscripción',
      privacy_policy_url: `${APP_URL}/privacidad`,
      terms_of_service_url: `${APP_URL}/terminos`,
    },
    default_return_url: `${APP_URL}/configuracion/billing`,
    features: {
      customer_update: { enabled: true, allowed_updates: ['email', 'address', 'tax_id', 'name'] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end', proration_behavior: 'none' },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ['price'],
        proration_behavior: 'create_prorations',
        products: products.map(p => ({ product: p.product as string, prices: [p.id] })),
      },
    },
    metadata: { archivum: '1' },
  })
  console.log(`         creada ${conf.id}`)
  console.log(`         STRIPE_PORTAL_CONFIGURATION_ID=${conf.id}   ← ponerlo en Vercel`)
}

async function main() {
  const account = await stripe.accounts.retrieveCurrent()
  console.log(`Cuenta ${account.id} (${account.settings?.dashboard?.display_name ?? 'sin nombre'}), modo ${isLiveKey ? 'REAL' : 'pruebas'}`)
  console.log(`Cobros activados: ${account.charges_enabled ? 'sí' : 'no'} · pagos al banco: ${account.payouts_enabled ? 'sí' : 'no'}`)
  if (isLiveKey && !account.charges_enabled) warn('la cuenta aún no puede cobrar en real: falta completar la activación en el panel de Stripe')
  console.log(APPLY ? 'Creando lo que falte.' : 'Ensayo: no se crea nada (añade --apply para crear).')

  const prices = await checkPrices()
  await checkTaxRate()
  await checkWebhook()
  await checkPortal(prices)

  console.log(`\n${pending} cosa(s) ${APPLY ? 'creadas o revisadas' : 'por crear'}, ${problems} aviso(s).`)
  console.log('Además, a mano en el panel: correo antes de que acabe la prueba (Settings → Billing → Subscriptions and emails),')
  console.log('datos fiscales de la empresa en las facturas (Settings → Business details, NIF) y recibos por correo.')
  if (problems) process.exitCode = 2
}

main().catch(err => {
  console.error(err?.message ?? err)
  process.exit(1)
})
