import type { SupabaseClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { sendWithRetry } from '@/lib/resend-send'
import { ADMIN_EMAIL } from '@/lib/contact'

/**
 * Borrado automático de las organizaciones de cuentas eliminadas, cuando vence
 * su plazo (migración 20261201_purge_deleted_orgs.sql). Lo llama cada día
 * /api/cron/mark-overdue.
 *
 * La base de datos se vacía con purge_deleted_organizations(), que conserva
 * los registros fiscales. Aquí se borran los ficheros, que el SQL no puede:
 * todo lo de la carpeta de la organización en `documents` salvo los PDF de las
 * facturas (`<org>/invoices/`), y el logo. Después se avisa a administración.
 */

type PurgedOrg = { id: string; name: string | null; counts: Record<string, number>; kept: string[]; errors: Record<string, string> }

const KEEP_PREFIX = 'invoices/'

/** Todas las rutas bajo `prefix` en el bucket (Storage lista por carpetas). */
async function listAll(db: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const out: string[] = []
  const walk = async (dir: string) => {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.storage.from(bucket).list(dir, { limit: 1000, offset })
      if (error) throw error
      if (!data?.length) break
      for (const entry of data) {
        const path = `${dir}/${entry.name}`
        // Las carpetas vienen sin id ni metadata.
        if (entry.id === null || entry.metadata == null) await walk(path)
        else out.push(path)
      }
      if (data.length < 1000) break
    }
  }
  await walk(prefix)
  return out
}

async function removeFiles(db: SupabaseClient, orgId: string): Promise<{ removed: number; error?: string }> {
  try {
    const files = (await listAll(db, 'documents', orgId))
      .filter(p => !p.slice(orgId.length + 1).startsWith(KEEP_PREFIX))
    for (let i = 0; i < files.length; i += 100) {
      const { error } = await db.storage.from('documents').remove(files.slice(i, i + 100))
      if (error) throw error
    }
    const logos = await listAll(db, 'logos', orgId).catch(() => [] as string[])
    if (logos.length) await db.storage.from('logos').remove(logos)
    return { removed: files.length + logos.length }
  } catch (err) {
    return { removed: 0, error: (err as { message?: string })?.message ?? String(err) }
  }
}

export async function purgeDeletedOrganizations(db: SupabaseClient): Promise<{ purged: number; problems: number }> {
  const { data, error } = await db.rpc('purge_deleted_organizations', { p_dry_run: false })
  if (error) {
    // Sin la migración, la función no existe: no es un fallo del cron.
    console.warn('[org-purge] no se pudo ejecutar (¿falta 20261201_purge_deleted_orgs.sql?):', error.message)
    return { purged: 0, problems: 0 }
  }
  const orgs = ((data as { organizations?: PurgedOrg[] })?.organizations ?? [])
  if (!orgs.length) return { purged: 0, problems: 0 }

  const lines: string[] = []
  let problems = 0
  for (const org of orgs) {
    const files = await removeFiles(db, org.id)
    const tables = Object.entries(org.counts ?? {}).map(([t, n]) => `${t}: ${n}`).join(', ') || 'nada'
    const errs = Object.entries(org.errors ?? {})
    if (errs.length || files.error) problems++
    lines.push(
      `• ${org.name ?? '(sin nombre)'} (${org.id})\n` +
      `  Borrado: ${tables}. Ficheros: ${files.removed}.` +
      (org.kept?.length ? `\n  Conservado por estar ligado a facturas: ${org.kept.join(', ')}.` : '') +
      (errs.length ? `\n  ⚠ Errores: ${errs.map(([t, m]) => `${t} (${m})`).join('; ')}` : '') +
      (files.error ? `\n  ⚠ Ficheros: ${files.error}` : ''),
    )
    console.log('[org-purge]', org.id, org.counts, files)
  }

  const key = process.env.RESEND_API_KEY
  if (key) {
    const text =
      `Se han borrado automáticamente ${orgs.length} organización(es) de cuentas eliminadas ` +
      `al cumplirse su plazo de 15 días.\n\n${lines.join('\n\n')}\n\n` +
      `Se conservan, por obligación legal, las facturas emitidas, sus PDF y los registros VERI*FACTU.`
    await sendWithRetry(new Resend(key), {
      from: process.env.RESEND_FROM ?? 'onboarding@resend.dev',
      to: ADMIN_EMAIL,
      subject: problems ? `Borrado automático de cuentas (${problems} con avisos)` : 'Borrado automático de cuentas',
      text,
    }).catch(err => console.error('[org-purge] aviso por correo:', err))
  }
  return { purged: orgs.length, problems }
}
