import { createClient as createAdminClient } from '@supabase/supabase-js'
import { CONTACT_EMAIL } from '@/lib/contact'

/**
 * Límite de correos que una organización puede mandar desde Archivum
 * (migración 20261130_email_send_log.sql).
 *
 * Holgado para una empresa que factura de verdad y corto para quien quiera
 * usar nuestro remitente para mandar correo masivo.
 */
export const EMAIL_LIMITS = {
  perTenMinutes: 30,
  perDay: 300,
} as const

function admin() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  )
}

export type EmailLimitResult = { ok: true } | { ok: false; detail: string }

/** ¿Puede la organización mandar otro correo ahora? Si falta la tabla, deja pasar. */
export async function checkEmailLimit(orgId: string): Promise<EmailLimitResult> {
  const db = admin()
  const since = (ms: number) => new Date(Date.now() - ms).toISOString()

  const count = async (fromIso: string) => {
    const { count, error } = await db.from('email_send_log')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .gte('sent_at', fromIso)
    if (error) throw error
    return count ?? 0
  }

  try {
    const [recent, today] = await Promise.all([count(since(10 * 60_000)), count(since(24 * 3_600_000))])
    if (recent >= EMAIL_LIMITS.perTenMinutes) {
      return { ok: false, detail: `Has enviado ${recent} correos en los últimos 10 minutos. Espera un poco antes de seguir.` }
    }
    if (today >= EMAIL_LIMITS.perDay) {
      return { ok: false, detail: `Has llegado al máximo de ${EMAIL_LIMITS.perDay} correos al día. Si lo necesitas, escríbenos a ${CONTACT_EMAIL}.` }
    }
  } catch (err) {
    console.warn('[email-limit] sin límite (¿falta 20261130_email_send_log.sql?):', (err as { message?: string })?.message ?? err)
  }
  return { ok: true }
}

export async function logEmailSent(orgId: string, userId: string, recipient: string): Promise<void> {
  const { error } = await admin().from('email_send_log').insert({ organization_id: orgId, user_id: userId, recipient })
  if (error) console.warn('[email-limit] no se pudo apuntar el envío:', error.message)
}
