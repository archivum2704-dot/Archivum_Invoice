import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/app-shell'
import { SubscriptionBanner } from '@/components/subscription-banner'
import { PaymentRequiredGate } from '@/components/payment-required-gate'
import { paymentRequired } from '@/lib/pricing'

/** How many days between subscription expiry and data deletion */
const GRACE_DAYS = 15

/** Monthly document quota per plan (used when topping up via webhook) */
export const PLAN_MONTHLY_DOCS: Record<string, number> = {
  free:    20,
  starter: 200,
  pro:     500,
}

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  // ── Single-device session check ────────────────────────────────────────────
  const cookieStore = await cookies()
  const sidCookie   = cookieStore.get('archivum_sid')?.value

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, active_session_id, current_org_id, platform_role')
    .eq('id', user.id)
    .single()

  // If a session_id exists in DB but doesn't match the cookie → another device
  // logged in and invalidated this session. Sign out and redirect.
  if (
    profile?.active_session_id &&
    sidCookie &&
    profile.active_session_id !== sidCookie
  ) {
    await supabase.auth.signOut()
    redirect('/auth/login?reason=other_device')
  }

  // No cookie but authenticated (the archivum_sid cookie lasts 30 days, the
  // Supabase session longer): leave active_session_id alone. Rewriting it
  // here, as this did, could not set the matching cookie from a Server
  // Component, so every page load rotated the id again and threw the user's
  // other device out to the login page over and over. The next sign-in
  // registers a fresh id through /api/auth/register-session.

  // ── Onboarding gate ────────────────────────────────────────────────────────
  const { data: memberships } = await supabase
    .from('organization_members')
    .select('id')
    .eq('user_id', user.id)
    .limit(1)

  if (!memberships?.length) redirect('/onboarding')

  // ── Subscription status check ──────────────────────────────────────────────
  const orgId = profile?.current_org_id
  let subscriptionBanner: React.ReactNode = null
  // Prueba de 30 días terminada sin contratar: la app queda bloqueada hasta
  // pagar (lib/pricing.ts → paymentRequired; decisión del 17 dic 2026).
  let mustPay = false

  if (orgId) {
    const { data: org } = await supabase
      .from('organizations')
      .select(
        'subscription_status, subscription_plan, current_period_end, doc_quota_pool, deletion_scheduled_at, expiry_notified_at, trial_ends_at, stripe_subscription_id'
      )
      .eq('id', orgId)
      .single()

    if (org) {
      mustPay = paymentRequired(org, { isPlatformAdmin: profile?.platform_role === 'super_admin' })
      const now         = new Date()
      const periodEnd   = org.current_period_end ? new Date(org.current_period_end) : null
      const isExpired   = ['canceled', 'unpaid'].includes(org.subscription_status ?? '') && periodEnd && now > periodEnd
      const isPastDue   = org.subscription_status === 'past_due'
      const isPaused    = org.subscription_status === 'paused'

      // Schedule deletion if not already set. Written with the service-role
      // client: billing columns are locked against the member's own session,
      // and this is the app doing bookkeeping, not the member editing a plan.
      if (isExpired && !org.deletion_scheduled_at) {
        const deletionDate = new Date(periodEnd!.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000)
        const admin = await createClient(true)
        await admin
          .from('organizations')
          .update({
            deletion_scheduled_at: deletionDate.toISOString(),
            expiry_notified_at: now.toISOString(),
          })
          .eq('id', orgId)
      }

      // Compute days until deletion
      let daysUntilDeletion: number | null = null
      if (org.deletion_scheduled_at) {
        const diff = new Date(org.deletion_scheduled_at).getTime() - now.getTime()
        daysUntilDeletion = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
      }

      // Show banner if subscription is not healthy
      if (isExpired || isPastDue || isPaused) {
        const bannerStatus =
          isPastDue  ? 'past_due' :
          isPaused   ? 'paused' :
          isExpired  ? 'expired' : 'canceled'

        subscriptionBanner = (
          <SubscriptionBanner
            status={bannerStatus as any}
            daysUntilDeletion={daysUntilDeletion}
            readOnly={!!isExpired}
          />
        )
      }
    }
  }

  return (
    <AppShell>
      {subscriptionBanner}
      <PaymentRequiredGate required={mustPay}>{children}</PaymentRequiredGate>
    </AppShell>
  )
}
