import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { getIvaTaxRateId, subscriptionHasIva } from '@/lib/stripe-tax'
import { getStripe, PRICES } from '@/lib/stripe'

export async function POST(req: NextRequest) {
  try {
    const { orgId, extraUsers, extraDocs, extraCompanies = 0 } = await req.json()
    if (!orgId || extraUsers == null || extraDocs == null) {
      return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
    }
    const validQty = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1000
    if (!validQty(extraUsers) || !validQty(extraDocs) || !validQty(extraCompanies)) {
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
      .select('stripe_subscription_id, subscription_status')
      .eq('id', orgId)
      .single()

    if (!org?.stripe_subscription_id) {
      return NextResponse.json({ error: 'no_subscription' }, { status: 400 })
    }
    if (!['active', 'trialing'].includes(org.subscription_status)) {
      return NextResponse.json({ error: 'subscription_not_active' }, { status: 400 })
    }

    const stripe = getStripe()
    const sub = await stripe.subscriptions.retrieve(org.stripe_subscription_id)

    const [usersPrice, docsPrice, companiesPrice] = await Promise.all([
      stripe.prices.list({ lookup_keys: [PRICES.extraUsers],     limit: 1 }),
      stripe.prices.list({ lookup_keys: [PRICES.extraDocs],      limit: 1 }),
      stripe.prices.list({ lookup_keys: [PRICES.extraCompanies], limit: 1 }),
    ])

    const items: { id?: string; price?: string; quantity: number; deleted?: boolean; tax_rates?: string[] }[] = []

    const existingUsersItem     = sub.items.data.find(i => i.price.lookup_key === PRICES.extraUsers)
    const existingDocsItem      = sub.items.data.find(i => i.price.lookup_key === PRICES.extraDocs)
    const existingCompaniesItem = sub.items.data.find(i => i.price.lookup_key === PRICES.extraCompanies)

    // Extra users
    if (extraUsers > 0) {
      existingUsersItem
        ? items.push({ id: existingUsersItem.id, quantity: extraUsers })
        : usersPrice.data[0] && items.push({ price: usersPrice.data[0].id, quantity: extraUsers })
    } else if (existingUsersItem) {
      items.push({ id: existingUsersItem.id, quantity: 0, deleted: true })
    }

    // Extra docs
    if (extraDocs > 0) {
      existingDocsItem
        ? items.push({ id: existingDocsItem.id, quantity: extraDocs })
        : docsPrice.data[0] && items.push({ price: docsPrice.data[0].id, quantity: extraDocs })
    } else if (existingDocsItem) {
      items.push({ id: existingDocsItem.id, quantity: 0, deleted: true })
    }

    // Extra companies
    if (extraCompanies > 0) {
      existingCompaniesItem
        ? items.push({ id: existingCompaniesItem.id, quantity: extraCompanies })
        : companiesPrice.data[0] && items.push({ price: companiesPrice.data[0].id, quantity: extraCompanies })
    } else if (existingCompaniesItem) {
      items.push({ id: existingCompaniesItem.id, quantity: 0, deleted: true })
    }

    if (items.length === 0) {
      return NextResponse.json({ ok: true, changed: false })
    }

    // A new add-on line gets IVA when the subscription already pays it.
    // Subscriptions from before 3 Nov 2026 were sold without IVA and are left
    // as they were until that is decided (lib/stripe-tax.ts).
    if (subscriptionHasIva(sub)) {
      const iva = await getIvaTaxRateId(stripe)
      for (const it of items) if (it.price) it.tax_rates = [iva]
    }

    // error_if_incomplete: if the card is declined, Stripe rolls the change
    // back. Without it the new quantity stuck even unpaid, and the webhook
    // (customer.subscription.updated) added 250 documents per pack anyway.
    try {
      await stripe.subscriptions.update(org.stripe_subscription_id, {
        items,
        proration_behavior: 'always_invoice',
        payment_behavior: 'error_if_incomplete',
      })
    } catch (err: any) {
      if (err?.type === 'StripeCardError' || err?.code === 'card_declined' || err?.code === 'subscription_payment_intent_requires_action') {
        return NextResponse.json({
          error: 'payment_failed',
          detail: 'No se ha podido cobrar el cambio, así que no se ha aplicado. Revisa la tarjeta en «Gestionar facturación» y vuelve a intentarlo.',
        }, { status: 402 })
      }
      throw err
    }

    return NextResponse.json({ ok: true, changed: true })
  } catch (err) {
    console.error('[billing/update-addons]', err)
    return NextResponse.json({ error: 'server_error', detail: String(err) }, { status: 500 })
  }
}
