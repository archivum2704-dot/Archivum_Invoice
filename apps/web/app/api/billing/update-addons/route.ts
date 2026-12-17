import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { getIvaTaxRateId } from '@/lib/stripe-tax'
import { getStripe, isMissingStripeObject, PRICES } from '@/lib/stripe'
import { serverError } from '@/lib/api-errors'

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
      .select('stripe_subscription_id, subscription_status, extra_docs_quantity')
      .eq('id', orgId)
      .single()

    if (!org?.stripe_subscription_id) {
      return NextResponse.json({ error: 'no_subscription' }, { status: 400 })
    }
    if (!['active', 'trialing'].includes(org.subscription_status)) {
      return NextResponse.json({ error: 'subscription_not_active' }, { status: 400 })
    }

    const stripe = getStripe()
    let sub: Stripe.Subscription
    try {
      sub = await stripe.subscriptions.retrieve(org.stripe_subscription_id)
    } catch (err) {
      // Suscripción creada con las claves de pruebas: no existe en modo real.
      if (isMissingStripeObject(err)) {
        return NextResponse.json({ error: 'subscription_not_found' }, { status: 404 })
      }
      throw err
    }

    const [usersPrice, docsPrice, companiesPrice] = await Promise.all([
      stripe.prices.list({ lookup_keys: [PRICES.extraUsers],     limit: 1 }),
      stripe.prices.list({ lookup_keys: [PRICES.extraDocs],      limit: 1 }),
      stripe.prices.list({ lookup_keys: [PRICES.extraCompanies], limit: 1 }),
    ])

    const items: { id?: string; price?: string; quantity: number; deleted?: boolean; tax_rates?: string[] }[] = []

    const existingUsersItem     = sub.items.data.find(i => i.price.lookup_key === PRICES.extraUsers)
    const existingCompaniesItem = sub.items.data.find(i => i.price.lookup_key === PRICES.extraCompanies)

    // Extra users
    if (extraUsers > 0) {
      existingUsersItem
        ? items.push({ id: existingUsersItem.id, quantity: extraUsers })
        : usersPrice.data[0] && items.push({ price: usersPrice.data[0].id, quantity: extraUsers })
    } else if (existingUsersItem) {
      items.push({ id: existingUsersItem.id, quantity: 0, deleted: true })
    }

    // Extra companies
    if (extraCompanies > 0) {
      existingCompaniesItem
        ? items.push({ id: existingCompaniesItem.id, quantity: extraCompanies })
        : companiesPrice.data[0] && items.push({ price: companiesPrice.data[0].id, quantity: extraCompanies })
    } else if (existingCompaniesItem) {
      items.push({ id: existingCompaniesItem.id, quantity: 0, deleted: true })
    }

    // Bonos de documentos: pago único, no una línea de la suscripción.
    // archivum_extra_docs_onetime es un precio one_time, y Stripe no admite
    // precios de pago único entre las líneas de una suscripción: antes esta
    // ruta fallaba al comprar un bono. extraDocs es el total de bonos que
    // quiere tener la organización; se cobran solo los nuevos, en una factura
    // aparte que se paga ya con la tarjeta de la suscripción. El webhook
    // (invoice.payment_succeeded con metadata docs_packs) suma los documentos.
    const newPacks = extraDocs - (org.extra_docs_quantity ?? 0)

    if (items.length === 0 && newPacks <= 0) {
      return NextResponse.json({ ok: true, changed: false })
    }

    // IVA del 21 % en toda línea nueva (desde el 1 dic 2026, para todo el
    // mundo; las suscripciones antiguas lo reciben con /api/admin/apply-iva).
    const iva = await getIvaTaxRateId(stripe)

    if (newPacks > 0) {
      if (!docsPrice.data[0]) {
        return NextResponse.json({ error: 'stripe_price_not_found', detail: PRICES.extraDocs }, { status: 500 })
      }
      const invoice = await stripe.invoices.create({
        customer: sub.customer as string,
        collection_method: 'charge_automatically',
        pending_invoice_items_behavior: 'exclude',
        auto_advance: false,
        description: 'Bono de documentos Archivum',
        metadata: { org_id: orgId, docs_packs: String(newPacks) },
      })
      await stripe.invoiceItems.create({
        customer: sub.customer as string,
        invoice: invoice.id,
        pricing: { price: docsPrice.data[0].id },
        quantity: newPacks,
        tax_rates: [iva],
      })
      await stripe.invoices.finalizeInvoice(invoice.id!, { auto_advance: false })
      const pm = (sub as any).default_payment_method as string | null | undefined
      try {
        await stripe.invoices.pay(invoice.id!, pm ? { payment_method: pm } : {})
      } catch (err: any) {
        await stripe.invoices.voidInvoice(invoice.id!).catch(() => {})
        if (err?.type === 'StripeCardError' || err?.code === 'card_declined' || err?.code === 'invoice_payment_intent_requires_action') {
          return NextResponse.json({
            error: 'payment_failed',
            detail: 'No se ha podido cobrar el bono, así que no se ha añadido. Revisa la tarjeta en «Gestionar facturación» y vuelve a intentarlo.',
          }, { status: 402 })
        }
        throw err
      }
    }

    if (items.length === 0) {
      return NextResponse.json({ ok: true, changed: true })
    }

    for (const it of items) if (it.price) it.tax_rates = [iva]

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
    return serverError('billing/update-addons', err)
  }
}
