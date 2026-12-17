"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { CheckCircle2, Loader2 } from "lucide-react"
import { useOrganization } from "@/lib/context/organization-context"
import { useBilling } from "@/lib/hooks/use-billing"
import { PLANS } from "@/lib/pricing"

/** How long to wait for Stripe's webhook before showing the result anyway. */
const CONFIRM_TIMEOUT_MS = 30_000
/** Seconds on the «todo en orden» screen before going back to the account. */
const RETURN_AFTER_S = 6

/**
 * Where Stripe sends the customer after paying (success_url). Waits for the
 * webhook to apply the purchase, says so, then takes them back to their
 * account (17 dic 2026: they used to land on the billing page with no word
 * that the payment had gone through).
 */
export function PurchaseCompleteView() {
  const router = useRouter()
  const { currentOrg } = useOrganization()
  const { billing, mutate } = useBilling(currentOrg?.id ?? null)
  const [kind, setKind] = useState<"plan" | "bono">("plan")
  const [timedOut, setTimedOut] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(RETURN_AFTER_S)

  useEffect(() => {
    setKind(new URLSearchParams(window.location.search).get("tipo") === "bono" ? "bono" : "plan")
    const t = setTimeout(() => setTimedOut(true), CONFIRM_TIMEOUT_MS)
    return () => clearTimeout(t)
  }, [])

  // A bono only adds documents to the quota; a plan has to show up as a live
  // Stripe subscription before the account opens again.
  const confirmed = kind === "bono"
    ? !!billing
    : !!billing?.hasStripeSubscription &&
      (billing.subscriptionStatus === "active" || billing.subscriptionStatus === "trialing")

  // Ask again every 2 s until the webhook has written the purchase.
  useEffect(() => {
    if (confirmed || timedOut) return
    const id = setInterval(() => { void mutate() }, 2000)
    return () => clearInterval(id)
  }, [confirmed, timedOut, mutate])

  const done = confirmed || timedOut
  const destination = "/dashboard"

  useEffect(() => {
    if (!confirmed) return
    if (secondsLeft <= 0) { router.replace(destination); return }
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(t)
  }, [confirmed, secondsLeft, destination, router])

  const planName = billing ? PLANS[billing.plan as keyof typeof PLANS]?.name : null

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        {done ? (
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" aria-hidden />
        ) : (
          <Loader2 className="mx-auto h-14 w-14 animate-spin text-muted-foreground" aria-hidden />
        )}

        <h1 className="mt-5 text-xl font-semibold text-foreground">
          {done ? "Pago completado" : "Confirmando tu pago…"}
        </h1>

        <p className="mt-3 text-sm text-muted-foreground">
          {!done && "Stripe nos está confirmando el pago. Tarda unos segundos."}
          {confirmed && kind === "plan" && (
            <>Todo en orden: tu plan{planName ? ` ${planName}` : ""} ya está activo.</>
          )}
          {confirmed && kind === "bono" && "Todo en orden: los documentos del bono se suman a tu cupo."}
          {timedOut && !confirmed &&
            "Hemos recibido el pago. Tu cuenta se actualiza en cuanto Stripe lo confirme; puedes seguir y recargar en un momento."}
        </p>

        {confirmed && (
          <p className="mt-2 text-xs text-muted-foreground">
            Te llevamos a tu cuenta en {secondsLeft} s.
          </p>
        )}

        {done && (
          <Link
            href={destination}
            className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Volver a mi cuenta
          </Link>
        )}
      </div>
    </div>
  )
}
