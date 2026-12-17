import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isTrialAvailable, paymentRequired, resolveEntitlements } from '@/lib/pricing'
import { getBillingStore } from '@/lib/store-billing-server'
import { serverError } from '@/lib/api-errors'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const orgId = searchParams.get('orgId')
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

    // Platform admins (super_admin) are never limited, in any organization.
    const { data: callerProfile } = await supabase
      .from('profiles')
      .select('platform_role')
      .eq('id', user.id)
      .single()
    const isPlatformAdmin = callerProfile?.platform_role === 'super_admin'

    if (!member && !isPlatformAdmin) return NextResponse.json({ error: 'not_member' }, { status: 403 })

    // Count members, documents and companies
    const [{ count: memberCount }, { count: documentCount }, clients] = await Promise.all([
      supabase.from('organization_members').select('*', { count: 'exact', head: true }).eq('organization_id', orgId),
      supabase.from('documents').select('*', { count: 'exact', head: true }).eq('organization_id', orgId),
      // The plan limits clients; suppliers do not count (20261015_company_kind.sql).
      supabase.from('companies').select('*', { count: 'exact', head: true }).eq('organization_id', orgId).neq('kind', 'supplier'),
    ])
    // Before that migration there is no `kind` column: every company is a client.
    const companyCount = clients.error
      ? (await supabase.from('companies').select('*', { count: 'exact', head: true }).eq('organization_id', orgId)).count
      : clients.count

    const { data: org } = await supabase
      .from('organizations')
      .select(`
        subscription_plan, subscription_status, trial_ends_at, current_period_end,
        extra_users_quantity, extra_docs_quantity, extra_companies_quantity,
        stripe_customer_id, stripe_subscription_id
      `)
      .eq('id', orgId)
      .single()

    const extraUsersQuantity     = org?.extra_users_quantity     ?? 0
    const extraDocsQuantity      = org?.extra_docs_quantity      ?? 0
    const extraCompaniesQuantity = org?.extra_companies_quantity ?? 0
    const subscriptionStatus     = org?.subscription_status ?? null

    // Every limit comes from one place, so what this reports is exactly what
    // the create endpoints will enforce.
    const { planId, isActive, maxUsers, maxDocs, maxCompanies } =
      resolveEntitlements(org, { isPlatformAdmin })
    const hasSubscription = isActive

    return NextResponse.json({
      plan: planId,
      subscriptionStatus,
      trialEndsAt:          org?.trial_ends_at      ?? null,
      trialAvailable:       isTrialAvailable(org),
      currentPeriodEnd:     org?.current_period_end ?? null,
      extraUsersQuantity,
      extraDocsQuantity,
      extraCompaniesQuantity,
      documentCount:        documentCount ?? 0,
      memberCount:          memberCount   ?? 0,
      companyCount:         companyCount  ?? 0,
      maxUsers,
      maxDocs,
      maxCompanies,
      hasSubscription,
      hasCustomer:          !!org?.stripe_customer_id,
      // A trial started at sign-up has no Stripe subscription behind it: the
      // billing screen must offer to contract, not to manage one.
      hasStripeSubscription: !!org?.stripe_subscription_id,
      // Paid through the App Store or Google Play: managed in that store.
      billingStore:         await getBillingStore(supabase, orgId),
      isAdmin:              isPlatformAdmin || ['owner', 'admin'].includes(member?.role ?? ''),
      // La prueba terminó sin contratar: la app queda bloqueada hasta pagar.
      paymentRequired:      paymentRequired(org, { isPlatformAdmin }),
    })
  } catch (err) {
    return serverError('billing/status', err)
  }
}
