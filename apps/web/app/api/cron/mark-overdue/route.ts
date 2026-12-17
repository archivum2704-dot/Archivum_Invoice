import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { cronRequestIsAuthorised } from "@/lib/cron-auth"
import { purgeDeletedOrganizations } from "@/lib/org-purge"

/**
 * GET /api/cron/mark-overdue
 *
 * Called daily by Vercel Cron (vercel.json → crons).
 * Marks all pending documents whose due_date has passed as "overdue".
 *
 * Protected by CRON_SECRET env var — Vercel automatically sends
 * Authorization: Bearer <CRON_SECRET> from its infrastructure.
 */
// Vercel Hobby caps this at 60 seconds (a higher value fails the build).
export const maxDuration = 60

export async function GET(request: Request) {
  if (!cronRequestIsAuthorised(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const supabase = await createClient(true) // admin = service role, bypasses RLS
    const today = new Date().toISOString().slice(0, 10)

    const { data, error } = await supabase
      .from("documents")
      .update({ status: "overdue", updated_at: new Date().toISOString() })
      .eq("status", "pending")
      .lt("due_date", today)
      .select("id")

    if (error) throw error

    const count = data?.length ?? 0
    console.log(`[mark-overdue] Marked ${count} documents as overdue (${today})`)

    // Free trials (the 30 days of Pro given at sign-up) that ended without a
    // Stripe subscription move to plan 'free'. There is no free plan for sale
    // any more (17 Dec 2026): 'free' now means "has to pay", and
    // paymentRequired() in lib/pricing.ts locks the app until they contract.
    // Status stays 'active': 'canceled' would make (protected)/layout.tsx
    // schedule its data for deletion. Runs here because Hobby allows only two
    // cron jobs. trial_ends_at stays, so no second trial.
    const { data: expired, error: trialErr } = await supabase
      .from("organizations")
      .update({ subscription_plan: "free", subscription_status: "active" })
      .eq("subscription_status", "trialing")
      .neq("subscription_plan", "free")
      .is("stripe_subscription_id", null)
      .lt("trial_ends_at", new Date().toISOString())
      .select("id")
    if (trialErr) console.error("[mark-overdue] trial expiry:", trialErr)
    const trialsEnded = expired?.length ?? 0
    if (trialsEnded) console.log(`[mark-overdue] ${trialsEnded} free trials ended → free plan`)

    // Organizations of deleted accounts whose 15 days have passed: emptied
    // except for the fiscal records (lib/org-purge.ts). Here too because
    // Hobby allows only two cron jobs. A failure must not fail the cron.
    const purge = await purgeDeletedOrganizations(supabase as any)
      .catch(err => { console.error("[mark-overdue] org purge:", err); return { purged: 0, problems: 1 } })

    return NextResponse.json({
      ok: true,
      date: today,
      markedOverdue: count,
      trialsEnded,
      organizationsPurged: purge.purged,
      purgeProblems: purge.problems,
    })
  } catch (err: any) {
    console.error("[mark-overdue] Error:", err)
    return NextResponse.json({ error: "server_error" }, { status: 500 })
  }
}
