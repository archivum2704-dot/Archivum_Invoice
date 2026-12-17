import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { getIvaTaxRateId } from '@/lib/stripe-tax'
import { getStripe, PRICES } from '@/lib/stripe'
import { getOrCreateCustomer } from '@/lib/stripe-customer'
import { paymentRequired } from '@/lib/pricing'
import { serverError } from '@/lib/api-errors'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://archivum2704-dot.vercel.app'

/**
 * POST /api/billing/buy-docs — compra de bonos de documentos sin suscripción.
 *
 * Para organizaciones con plan pero sin suscripción de Stripe (la prueba del
 * registro, o un plan dado desde el panel). Antes la única forma de comprar un
 * bono era contratar a la vez un plan, y la pantalla ofrecía otra prueba de
 * 30 días. Esto abre un Checkout de pago único (mode 'payment') solo con los
 * bonos; el webhook (checkout.session.completed) suma los documentos.
 *
 * Con una suscripción activa los bonos siguen yendo por /api/billing/update-addons,
 * que los cobra con la tarjeta de la suscripción sin salir de la web.
 */
export async function POST(req: NextRequest) {
  try {
    const { orgId, packs } = await req.json() as { orgId?: string; packs?: number }
    if (!orgId) return NextResponse.json({ error: 'missing_org' }, { status: 400 })
    if (!Number.isInteger(packs) || (packs as number) < 1 || (packs as number) > 100) {
      return NextResponse.json({ error: 'invalid_quantity' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

    const { data: member } = await supabase
      .from('organization_members')
      .select('role')
      .eq('organization_id', orgId)
      .eq('user_id', user.id)
      .single()
    if (!member || !['owner', 'admin'].includes(member.role)) {
      return NextResponse.json({ error: 'not_authorized' }, { status: 403 })
    }

    const admin = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    )
    const { data: org } = await admin
      .from('organizations')
      .select('id, name, stripe_customer_id, subscription_plan, subscription_status, trial_ends_at, stripe_subscription_id')
      .eq('id', orgId)
      .single()
    if (!org) return NextResponse.json({ error: 'org_not_found' }, { status: 404 })

    // Sin plan en vigor, un bono no sirve: la cuenta está bloqueada hasta contratar.
    if (paymentRequired(org)) {
      return NextResponse.json({ error: 'plan_required' }, { status: 409 })
    }

    const stripe = getStripe()
    const { data: price } = await stripe.prices.list({ lookup_keys: [PRICES.extraDocs], limit: 1 })
    if (!price[0]) {
      return NextResponse.json({ error: 'stripe_price_not_found', detail: PRICES.extraDocs }, { status: 500 })
    }

    const { data: profile } = await supabase.from('profiles').select('email').eq('id', user.id).single()
    const customerId = await getOrCreateCustomer(stripe, admin, org, profile?.email ?? user.email)
    const iva = await getIvaTaxRateId(stripe)

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{ price: price[0].id, quantity: packs as number, tax_rates: [iva] }],
      // docs_packs lo lee el webhook en checkout.session.completed.
      metadata: { org_id: orgId, docs_packs: String(packs), kind: 'docs_packs' },
      payment_intent_data: { metadata: { org_id: orgId, docs_packs: String(packs) } },
      // Factura de Stripe para el cliente. Su metadata NO lleva docs_packs:
      // los documentos se suman una sola vez, en checkout.session.completed.
      invoice_creation: {
        enabled: true,
        invoice_data: {
          description: 'Bono de documentos Archivum',
          metadata: { org_id: orgId, bono_checkout: '1' },
        },
      },
      success_url: `${APP_URL}/configuracion/billing?bono=ok`,
      cancel_url:  `${APP_URL}/configuracion/billing`,
      billing_address_collection: 'auto',
      locale: 'es',
    })

    return NextResponse.json({ url: session.url })
  } catch (err) {
    return serverError('billing/buy-docs', err)
  }
}
