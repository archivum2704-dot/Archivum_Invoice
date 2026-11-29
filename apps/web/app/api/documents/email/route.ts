import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { sendWithRetry, explainResendError } from '@/lib/resend-send'
import { getApiClient } from '@/lib/supabase/api-auth'
import { renderDocument, type DocKind } from '@/lib/document-render'
import { buildDocumentEmail, buildDocumentSubject } from '@/lib/document-email'
import { checkEmailLimit, logEmailSent } from '@/lib/email-limit'

export const runtime = 'nodejs'

const FROM_EMAIL = process.env.RESEND_FROM ?? 'onboarding@resend.dev'

// Deliberately permissive: the point is to reject typos and obvious rubbish,
// not to police what a valid address may look like.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// The note the sender adds to the email. Long enough for a real message,
// short enough that nobody pastes a whole mailing into it.
const MAX_MESSAGE = 2000

/**
 * Email an invoice, quote or delivery note to its client, PDF attached.
 *
 * The document is rendered through the caller's own Supabase client, so RLS —
 * not this route — decides whether they may send it. Resend is only reached
 * once that read has succeeded.
 */
export async function POST(req: NextRequest) {
  try {
    const { kind, id, to, message } = await req.json() as {
      kind?: DocKind; id?: string; to?: string; message?: string
    }

    if (!id || (kind !== 'invoice' && kind !== 'quote')) {
      return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
    }
    if (typeof message === 'string' && message.length > MAX_MESSAGE) {
      return NextResponse.json({ error: 'message_too_long', detail: `El mensaje no puede pasar de ${MAX_MESSAGE} caracteres.` }, { status: 422 })
    }

    const supabase = await getApiClient(req)
    const { data: { user }, error: authErr } = await supabase.auth.getUser()
    if (authErr || !user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

    const doc = await renderDocument(supabase, kind, id)
    if (!doc) return NextResponse.json({ error: 'not_found' }, { status: 404 })

    const recipient = (to ?? doc.clientEmail ?? '').trim()
    if (!recipient) {
      return NextResponse.json({
        error: 'no_recipient',
        detail: 'Este cliente no tiene correo guardado. Añádelo en su ficha o escríbelo al enviar.',
      }, { status: 422 })
    }
    if (!EMAIL_RE.test(recipient)) {
      return NextResponse.json({ error: 'invalid_email', detail: 'La dirección de correo no es válida.' }, { status: 422 })
    }

    const key = process.env.RESEND_API_KEY
    if (!key) {
      return NextResponse.json({
        error: 'email_not_configured',
        detail: 'El envío de correo no está configurado en el servidor (falta RESEND_API_KEY).',
      }, { status: 503 })
    }

    // Without a limit, anyone who signs up could use our sender address for
    // bulk mail (20261130_email_send_log.sql).
    const limit = await checkEmailLimit(doc.organizationId)
    if (!limit.ok) {
      return NextResponse.json({ error: 'email_rate_limited', detail: limit.detail }, { status: 429 })
    }

    const { error: sendErr } = await sendWithRetry(new Resend(key), {
      from: FROM_EMAIL,
      to: recipient,
      replyTo: user.email ?? undefined,
      subject: buildDocumentSubject(doc),
      html: buildDocumentEmail(doc, message),
      attachments: [{ filename: doc.filename, content: Buffer.from(doc.bytes).toString('base64') }],
    })
    if (sendErr) {
      console.error('[documents/email] Resend error:', sendErr)
      const quota = sendErr.name === 'daily_quota_exceeded' || sendErr.name === 'monthly_quota_exceeded'
      return NextResponse.json({ error: quota ? 'email_quota_exceeded' : 'send_failed', detail: explainResendError(sendErr) }, { status: quota ? 429 : 502 })
    }

    await logEmailSent(doc.organizationId, user.id, recipient)

    // Record that the invoice went out, so it reads "Enviada" instead of
    // just "Emitida" (WEB-014). Best-effort: the mail has already left, and a
    // database without 20260930_invoice_sent.sql must not turn that into an
    // error.
    let sentAt: string | null = null
    if (kind === 'invoice') {
      const now = new Date().toISOString()
      const { error: markErr } = await supabase.from('invoices')
        .update({ sent_at: now, sent_to: recipient }).eq('id', id)
      if (markErr) console.warn('[documents/email] could not record sent_at:', markErr.message)
      else sentAt = now
    }

    return NextResponse.json({ success: true, to: recipient, sentAt })
  } catch (err) {
    console.error('[documents/email] error:', err)
    return NextResponse.json({ error: 'server_error', detail: String(err) }, { status: 500 })
  }
}
