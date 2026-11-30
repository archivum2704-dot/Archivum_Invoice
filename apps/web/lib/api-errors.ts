import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { SUPPORT_EMAIL } from '@/lib/contact'

/**
 * Respuesta para un error inesperado en una ruta de /api.
 *
 * Antes se devolvía `detail: String(err)`: el usuario veía mensajes internos
 * (de Postgres, de Stripe, rutas de ficheros…), que no le sirven y enseñan
 * cómo está hecho el sistema. Ahora ve un mensaje claro con una referencia
 * corta; la misma referencia queda en los logs de Vercel junto al error real,
 * para encontrarlo si escribe a soporte.
 */
export function serverError(scope: string, err: unknown, status = 500) {
  const ref = randomUUID().slice(0, 8)
  console.error(`[${scope}] ref=${ref}`, err)
  return NextResponse.json({
    error: 'server_error',
    ref,
    detail: `Ha ocurrido un error inesperado. Inténtalo de nuevo; si se repite, escríbenos a ${SUPPORT_EMAIL} indicando la referencia ${ref}.`,
  }, { status })
}
