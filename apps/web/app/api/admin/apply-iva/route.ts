import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { getStripe } from '@/lib/stripe'
import { getIvaTaxRateId, subscriptionHasIva } from '@/lib/stripe-tax'

export const maxDuration = 60

/**
 * IVA del 21 % para TODAS las suscripciones (decisión del cliente, 1 dic 2026).
 *
 * Las contratadas antes del 3 de noviembre de 2026 se vendieron sin IVA. Esto
 * les pone el IVA como `default_tax_rates` de la suscripción, sin prorrateo:
 * se cobra **desde la próxima renovación**, no se recalcula lo ya pagado.
 *
 * GET  → ensayo: lista las suscripciones que aún no llevan IVA (con el correo
 *        del cliente, para avisarles antes).
 * POST → lo aplica. Solo super_admin.
 *
 * Los términos (apdo. 14) exigen avisar con antelación suficiente de un cambio
 * de precio en una suscripción activa: avisar primero, aplicar después.
 */

function admin() {
  return createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

async function requireSuperAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await admin().from('profiles').select('platform_role').eq('id', user.id).single()
  return profile?.platform_role === 'super_admin' ? user : null
}

type Pending = { subscriptionId: string; status: string; customerEmail: string | null; organization: string | null; nextChargeAt: string | null }

async function pendingSubscriptions(stripe: Stripe): Promise<{ pending: Pending[]; subs: Stripe.Subscription[]; checked: number; livemode: boolean | null }> {
  const db = admin()
  const { data: orgs } = await db.from('organizations').select('name, stripe_subscription_id').not('stripe_subscription_id', 'is', null)
  const orgBySub = new Map((orgs ?? []).map(o => [o.stripe_subscription_id as string, o.name as string]))

  const subs: Stripe.Subscription[] = []
  let checked = 0
  let livemode: boolean | null = null
  for (const status of ['active', 'trialing', 'past_due'] as const) {
    for await (const sub of stripe.subscriptions.list({ status, limit: 100, expand: ['data.customer'] })) {
      checked++
      livemode = sub.livemode
      if (!subscriptionHasIva(sub)) subs.push(sub)
    }
  }
  const pending = subs.map(sub => {
    const customer = sub.customer as Stripe.Customer | Stripe.DeletedCustomer
    const periodEnd = (sub as any).current_period_end ?? sub.items.data[0]?.current_period_end
    return {
      subscriptionId: sub.id,
      status: sub.status,
      customerEmail: 'email' in customer ? customer.email ?? null : null,
      organization: orgBySub.get(sub.id) ?? null,
      nextChargeAt: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    }
  })
  return { pending, subs, checked, livemode }
}

export async function GET() {
  if (!(await requireSuperAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 403 })
  try {
    const { pending, checked, livemode } = await pendingSubscriptions(getStripe())
    return NextResponse.json({ pending, checked, livemode })
  } catch (err) {
    console.error('[admin/apply-iva] GET', err)
    return NextResponse.json({ error: 'stripe_error' }, { status: 502 })
  }
}

export async function POST() {
  if (!(await requireSuperAdmin())) return NextResponse.json({ error: 'unauthorized' }, { status: 403 })
  try {
    const stripe = getStripe()
    const iva = await getIvaTaxRateId(stripe)
    const { subs } = await pendingSubscriptions(stripe)
    const applied: string[] = []
    const failed: { subscriptionId: string; error: string }[] = []
    for (const sub of subs) {
      try {
        await stripe.subscriptions.update(sub.id, { default_tax_rates: [iva], proration_behavior: 'none' })
        applied.push(sub.id)
      } catch (err) {
        failed.push({ subscriptionId: sub.id, error: (err as { message?: string })?.message ?? 'error' })
      }
    }
    console.log('[admin/apply-iva] aplicado', applied.length, 'fallidas', failed.length)
    return NextResponse.json({ applied: applied.length, failed })
  } catch (err) {
    console.error('[admin/apply-iva] POST', err)
    return NextResponse.json({ error: 'stripe_error' }, { status: 502 })
  }
}
