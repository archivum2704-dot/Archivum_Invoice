import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { getStripe, isMissingStripeObject } from '@/lib/stripe'
import { getBillingStore } from '@/lib/store-billing-server'
import { serverError } from '@/lib/api-errors'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://archivum2704-dot.vercel.app'

export async function POST(req: NextRequest) {
  try {
    const { orgId } = await req.json()
    if (!orgId) return NextResponse.json({ error: 'missing_org' }, { status: 400 })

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
      .select('stripe_customer_id')
      .eq('id', orgId)
      .single()

    // A subscription bought in the App Store or Google Play is managed there.
    if (await getBillingStore(admin, orgId)) {
      return NextResponse.json({ error: 'store_subscription' }, { status: 409 })
    }

    if (!org?.stripe_customer_id) {
      return NextResponse.json({ error: 'no_subscription' }, { status: 400 })
    }

    let session: Stripe.BillingPortal.Session
    try {
      session = await getStripe().billingPortal.sessions.create({
        customer: org.stripe_customer_id,
        return_url: `${APP_URL}/configuracion/billing`,
        // Creada por scripts/stripe/setup.ts. Sin ella, Stripe usa la
        // configuración por defecto del panel (y falla si nunca se guardó).
        ...(process.env.STRIPE_PORTAL_CONFIGURATION_ID && {
          configuration: process.env.STRIPE_PORTAL_CONFIGURATION_ID,
        }),
      })
    } catch (err) {
      // Id de cliente de la época de pruebas: no existe en la cuenta real.
      if (isMissingStripeObject(err)) {
        return NextResponse.json({ error: 'subscription_not_found' }, { status: 404 })
      }
      throw err
    }

    return NextResponse.json({ url: session.url })
  } catch (err) {
    return serverError('billing/portal', err)
  }
}
