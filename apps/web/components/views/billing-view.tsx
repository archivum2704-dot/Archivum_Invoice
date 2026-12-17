"use client"

import { useEffect, useRef, useState } from "react"
import {
  CreditCard, Users, FileText, Building2, CheckCircle2,
  AlertTriangle, XCircle, Clock, ChevronUp, ChevronDown,
  ExternalLink, Zap,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useOrganization } from "@/lib/context/organization-context"
import { useBilling } from "@/lib/hooks/use-billing"
import type { BillingStatus } from "@/lib/hooks/use-billing"
import { PLANS, PAID_PLANS, ADDONS } from "@/lib/pricing"
import { storeLabel } from "@/lib/store-billing"
import { LEGAL_VERSION } from "@/lib/legal/version"
import Link from "next/link"
import { BonusDocsCard } from "@/components/bonus-docs-card"

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatDate(iso: string | null) {
  if (!iso) return "—"
  return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })
}
function daysLeft(iso: string | null) {
  return Math.max(0, Math.ceil(((new Date(iso ?? 0).getTime()) - Date.now()) / 86_400_000))
}

/**
 * Mensaje para el usuario cuando el pago no puede empezar. Antes estos errores
 * se ignoraban: el botón volvía a su estado y no pasaba nada, y parecía que la
 * web «no dejaba comprar».
 */
function purchaseErrorMessage(data: { error?: string; detail?: string } | null): string {
  switch (data?.error) {
    case "legal_not_accepted":
      return "Marca la casilla de los términos y condiciones para continuar."
    case "plan_required":
      return "Contrata primero un plan: sin plan activo, los bonos no se pueden usar."
    case "not_authorized":
      return "Solo el propietario o un administrador de la organización puede contratar o cambiar el plan."
    case "store_subscription":
      return "Tu plan se paga a través de la tienda de aplicaciones. Cámbialo desde allí."
    case "no_subscription":
    case "subscription_not_found":
      return "No encontramos una suscripción activa. Contrata primero un plan."
    case "unauthorized":
      return "Tu sesión ha caducado. Vuelve a iniciar sesión e inténtalo de nuevo."
    default:
      return data?.detail ?? "No se ha podido abrir el pago. Inténtalo de nuevo en unos minutos."
  }
}

function StatusBadge({ status }: { status: BillingStatus["subscriptionStatus"] }) {
  const cfg: Record<string, { label: string; icon: React.ElementType; cls: string }> = {
    active:     { label: "Activa",           icon: CheckCircle2,  cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
    trialing:   { label: "Período de prueba",icon: Clock,         cls: "bg-blue-100 text-blue-700 border-blue-200" },
    past_due:   { label: "Pago pendiente",   icon: AlertTriangle, cls: "bg-amber-100 text-amber-700 border-amber-200" },
    canceled:   { label: "Cancelada",        icon: XCircle,       cls: "bg-muted text-muted-foreground border-border" },
    unpaid:     { label: "Impagada",         icon: XCircle,       cls: "bg-destructive/10 text-destructive border-destructive/20" },
    incomplete: { label: "Incompleta",       icon: AlertTriangle, cls: "bg-amber-100 text-amber-700 border-amber-200" },
    paused:     { label: "Pausada",          icon: Clock,         cls: "bg-muted text-muted-foreground border-border" },
  }
  const { label, icon: Icon, cls } = cfg[status] ?? cfg.canceled
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border", cls)}>
      <Icon className="w-3 h-3" />{label}
    </span>
  )
}

function ProgressBar({ value, max, danger }: { value: number; max: number; danger?: boolean }) {
  const pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100))
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{value.toLocaleString("es-ES")} / {max.toLocaleString("es-ES")}</span>
        <span className={cn(pct >= 80 ? (danger ? "text-destructive" : "text-amber-600") : "")}>{pct}%</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", pct >= 80 ? (danger ? "bg-destructive" : "bg-amber-400") : "bg-primary")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

function AddonStepper({ label, sublabel, value, onChange, price }: {
  label: string; sublabel: string; value: number; onChange: (v: number) => void; price: string
}) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{sublabel}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-primary">{price}</span>
        <div className="flex items-center border border-border rounded-lg overflow-hidden">
          <button onClick={() => onChange(Math.max(0, value - 1))} disabled={value === 0}
            className="w-8 h-8 flex items-center justify-center hover:bg-muted transition-colors disabled:opacity-30">
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <span className="w-8 text-center text-sm font-semibold tabular-nums border-x border-border">{value}</span>
          <button onClick={() => onChange(value + 1)}
            className="w-8 h-8 flex items-center justify-center hover:bg-muted transition-colors">
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main view ─────────────────────────────────────────────────────────────────

const IVA = 0.21
const eur = (n: number) => n.toFixed(2).replace(".", ",")

export function BillingView() {
  const { currentOrg, isOrgAdmin } = useOrganization()
  const { billing, loading, mutate } = useBilling(currentOrg?.id ?? null)

  const [extraUsers, setExtraUsers]     = useState(0)
  const [extraDocs,  setExtraDocs]      = useState(0)
  const [saving, setSaving]             = useState(false)
  const [redirecting, setRedirecting]   = useState<"checkout" | "portal" | null>(null)
  const [addonMsg, setAddonMsg]         = useState<string | null>(null)
  const [purchaseError, setPurchaseError] = useState<string | null>(null)
  // Bonos de documentos a comprar sin suscripción (pago único).
  const [docsOnly, setDocsOnly] = useState(1)
  const [bonoPaid, setBonoPaid] = useState(false)
  // Plan selected but not yet purchased — lets the user configure extras before checkout
  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null)
  // Aviso legal, anexo II/III: conditions accepted, unticked by default, before paying.
  const [acceptsLegal, setAcceptsLegal] = useState(false)

  // A Stripe subscription in force. The 30-day trial given at sign-up has
  // none: it shows Pro as the current plan, but there is nothing to manage in
  // the Stripe portal yet, and contracting goes through checkout.
  const hasStripeSub  = !!billing?.hasStripeSubscription
  // Paid through the App Store or Google Play: plan changes and cancellation
  // happen in that store, so this screen only explains where.
  const storeName     = storeLabel(billing?.billingStore)
  const isActive      = hasStripeSub && (billing?.subscriptionStatus === "active" || billing?.subscriptionStatus === "trialing")
  const signupTrialEnd = !hasStripeSub && billing?.subscriptionStatus === "trialing" && billing?.trialEndsAt
    && new Date(billing.trialEndsAt).getTime() > Date.now()
    ? new Date(billing.trialEndsAt)
    : null
  const addonsChanged = extraUsers > 0 || extraDocs > 0

  const currentPlanId = billing?.plan ?? "free"
  const currentPlan   = PLANS[currentPlanId as keyof typeof PLANS] ?? PLANS.free
  // Already-contracted quantities (read-only, shown as info)
  const contractedUsers = billing?.extraUsersQuantity ?? 0
  const contractedDocs  = billing?.extraDocsQuantity  ?? 0

  // Plan the user has selected to purchase (not yet active)
  const pendingPlan = pendingPlanId ? PLANS[pendingPlanId as keyof typeof PLANS] : null

  // La única prueba es la del registro: contratar después no da días gratis
  // (17 dic 2026). Solo se conservan los días que queden de esa prueba.
  // Contracting during the sign-up trial: no charge until it ends (the checkout
  // route passes trial_end), unless fewer than 48 h are left.
  const keepTrialUntil = signupTrialEnd && signupTrialEnd.getTime() > Date.now() + 48 * 3600 * 1000
    ? signupTrialEnd
    : null
  const firstChargeDate = (keepTrialUntil ?? new Date())
    .toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })

  // Llegada desde Ajustes → «Comprar» de un complemento (?extra=docs|users) o
  // «Mejorar» de un plan (?plan=business): deja la compra preparada. Con una
  // suscripción de Stripe, el complemento se añade a ella; sin suscripción
  // (prueba del registro o plan dado a mano) se contrata el plan con el
  // complemento, porque los complementos van con una suscripción.
  const extrasRef = useRef<HTMLDivElement>(null)
  const preselected = useRef(false)
  useEffect(() => {
    if (preselected.current || !billing || storeName) return
    preselected.current = true
    const params = new URLSearchParams(window.location.search)
    if (params.get("bono") === "ok") setBonoPaid(true)
    const extra = params.get("extra")
    const planParam = params.get("plan")
    const wantsPlan = planParam && planParam !== "free" && planParam in PLANS ? planParam : null
    if (!extra && !wantsPlan) return
    if (extra === "docs" && !wantsPlan && !isActive && currentPlanId !== "free") {
      // Sin suscripción, un bono se compra solo, sin contratar un plan.
      setDocsOnly(1)
      setTimeout(() => extrasRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 300)
      return
    }
    if (wantsPlan && wantsPlan !== currentPlanId) {
      if (isActive) return // cambio de plan con suscripción: botón «Cambiar» de su tarjeta
      setPendingPlanId(wantsPlan)
    } else if (!isActive && currentPlanId !== "free") {
      setPendingPlanId(currentPlanId)
    } else if (!isActive) {
      setPendingPlanId("starter")
    }
    if (extra === "docs") setExtraDocs(1)
    if (extra === "users") setExtraUsers(1)
    setTimeout(() => extrasRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 300)
  }, [billing, storeName, isActive, currentPlanId])

  // Which plan to use for cost calculations
  const displayPlan = pendingPlan ?? currentPlan

  // Monthly cost = base plan + ALL users (existing + new)
  const baseCost     = displayPlan.price
  const usersCost    = (contractedUsers + extraUsers) * ADDONS.extraUser.price
  const totalCost    = baseCost + usersCost
  const newUsersCost = extraUsers * ADDONS.extraUser.price

  // Extras panel is shown when active (manage existing) OR when user picked a plan to buy
  // A store subscription has no Stripe subscription to attach web extras to.
  const showExtras = !storeName && (isActive || pendingPlanId !== null)

  async function handleCheckout(planId: string, withExtraUsers = 0, withExtraDocs = 0) {
    setRedirecting("checkout"); setPurchaseError(null)
    const res  = await fetch("/api/billing/checkout", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orgId: currentOrg?.id,
        planId,
        extraUsers: withExtraUsers,
        extraDocs:  withExtraDocs,
        acceptedLegalVersion: acceptsLegal ? LEGAL_VERSION : undefined,
      }),
    })
    const data = await res.json().catch(() => null)
    setRedirecting(null)
    if (data?.url) window.location.href = data.url
    else if (data?.error === "already_subscribed") handlePortal()
    else setPurchaseError(purchaseErrorMessage(data))
  }

  async function handlePortal() {
    setRedirecting("portal"); setPurchaseError(null)
    const res  = await fetch("/api/billing/portal", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId: currentOrg?.id }),
    })
    const data = await res.json().catch(() => null)
    setRedirecting(null)
    if (data?.url) window.location.href = data.url
    else setPurchaseError(purchaseErrorMessage(data))
  }

  async function handleSaveAddons() {
    setSaving(true); setAddonMsg(null)
    const res  = await fetch("/api/billing/update-addons", {
      method: "POST", headers: { "Content-Type": "application/json" },
      // Send accumulated total (existing + what user is adding now)
      body: JSON.stringify({
        orgId: currentOrg?.id,
        extraUsers: contractedUsers + extraUsers,
        extraDocs:  contractedDocs  + extraDocs,
      }),
    })
    const data = await res.json().catch(() => ({ error: "server_error" }))
    setSaving(false)
    if (data.ok) { setAddonMsg("Cambios aplicados. El ajuste proporcional se facturará de inmediato."); await mutate() }
    else setAddonMsg(`Error: ${purchaseErrorMessage(data)}`)
  }

  // Bonos sin suscripción: pago único en Stripe Checkout (/api/billing/buy-docs).
  async function handleBuyDocs() {
    setRedirecting("checkout"); setPurchaseError(null)
    const res = await fetch("/api/billing/buy-docs", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId: currentOrg?.id, packs: docsOnly }),
    })
    const data = await res.json().catch(() => null)
    setRedirecting(null)
    if (data?.url) window.location.href = data.url
    else setPurchaseError(purchaseErrorMessage(data))
  }

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  )

  return (
    <div className="p-8 space-y-8 max-w-6xl">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <CreditCard className="w-6 h-6" /> Facturación y Plan
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Gestiona tu suscripción y límites de uso</p>
      </div>

      {billing?.paymentRequired && !storeName && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
          <strong>Tu prueba gratuita ha terminado.</strong>{" "}
          {isOrgAdmin
            ? "Para seguir usando Archivum, elige uno de los planes. No se ha borrado nada: en cuanto contrates recuperas todo lo que habías creado."
            : "Para seguir usando Archivum, el propietario o un administrador de tu organización tiene que contratar un plan."}
        </div>
      )}

      {bonoPaid && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-foreground">
          <strong>Pago recibido.</strong> Los documentos del bono se suman a tu cupo en cuanto Stripe confirma el pago, normalmente en unos segundos.
        </div>
      )}

      {purchaseError && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {purchaseError}
        </div>
      )}

      {storeName && (
        <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-foreground">
          <strong>Tu suscripción se paga a través de {storeName}.</strong>{" "}
          Para cambiar de plan o cancelarla, hazlo desde{" "}
          {billing?.billingStore === "app_store"
            ? "el iPhone: Ajustes → tu nombre → Suscripciones → Archivum."
            : "Google Play: tu perfil → Pagos y suscripciones → Suscripciones → Archivum."}
          {" "}Los bonos de documentos se compran desde la app. Los usuarios extra, de momento, solo se pueden
          contratar con una suscripción de la web.
        </div>
      )}

      {/* ── Plan cards ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {PAID_PLANS.map(plan => {
          const isCurrent = plan.id === currentPlanId
          const isPaid    = plan.price > 0
          const isUpgrade = plan.price > currentPlan.price

          return (
            <div key={plan.id} className={cn(
              "relative bg-card border rounded-2xl flex flex-col overflow-hidden transition-shadow",
              isCurrent
                ? "border-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.15)]"
                : "border-border hover:border-primary/40 hover:shadow-sm",
            )}>
              {/* Top ribbon */}
              {plan.highlight && !isCurrent && (
                <div className="bg-primary text-primary-foreground text-[10px] font-bold tracking-widest uppercase text-center py-1 px-3">
                  MÁS POPULAR
                </div>
              )}
              {isCurrent && (
                <div className="bg-primary/10 border-b border-primary/20 text-primary text-[10px] font-bold tracking-widest uppercase text-center py-1 px-3 flex items-center justify-center gap-1.5">
                  <Zap className="w-3 h-3" /> Plan actual
                </div>
              )}

              {/* Header */}
              <div className="p-5 pb-4">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <p className="text-base font-bold text-foreground">{plan.name}</p>
                  {isCurrent && billing?.subscriptionStatus && isPaid && (
                    <StatusBadge status={billing.subscriptionStatus} />
                  )}
                </div>

                {/* Price */}
                <div className="flex items-end gap-1 mb-1">
                  <span className="text-3xl font-extrabold text-foreground tracking-tight">
                    {plan.priceLabel.replace(" €", "")}
                  </span>
                  <span className="text-sm text-muted-foreground mb-0.5">€/mes + IVA</span>
                </div>

                {/* Renewal / trial info */}
                <p className="text-[11px] text-muted-foreground leading-tight">
                  {isCurrent && billing?.subscriptionStatus === "trialing"
                    ? `Prueba gratuita — quedan ${daysLeft(billing.trialEndsAt)} días`
                    : isCurrent && billing?.currentPeriodEnd && isPaid
                      ? `Renueva ${formatDate(billing.currentPeriodEnd)}`
                      : isPaid
                        ? "Sin permanencia"
                        : "Sin tarjeta · para siempre"}
                </p>
              </div>

              {/* Key stats */}
              <div className="mx-5 mb-4 grid grid-cols-3 gap-2">
                <div className="bg-muted/60 rounded-xl p-2.5 text-center">
                  <Users className="w-3.5 h-3.5 mx-auto mb-0.5 text-muted-foreground" />
                  <p className="text-sm font-bold text-foreground">{plan.users}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">usuarios</p>
                </div>
                <div className="bg-muted/60 rounded-xl p-2.5 text-center">
                  <FileText className="w-3.5 h-3.5 mx-auto mb-0.5 text-muted-foreground" />
                  <p className="text-sm font-bold text-foreground">{plan.docs.toLocaleString("es-ES")}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">documentos</p>
                </div>
                <div className="bg-muted/60 rounded-xl p-2.5 text-center">
                  <Building2 className="w-3.5 h-3.5 mx-auto mb-0.5 text-muted-foreground" />
                  <p className="text-sm font-bold text-foreground">{plan.records.toLocaleString("es-ES")}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">clientes y proveedores</p>
                </div>
              </div>

              {/* Feature list */}
              <ul className="px-5 pb-4 space-y-1.5 flex-1">
                {plan.features.map(f => (
                  <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className={cn("w-3.5 h-3.5 shrink-0 mt-px", isCurrent || plan.highlight ? "text-primary" : "text-emerald-500")} />
                    {f}
                  </li>
                ))}
              </ul>

              {/* CTA */}
              <div className="p-4 pt-2">
                {storeName && isPaid ? (
                  <div className="py-2.5 text-center text-xs text-muted-foreground">
                    {isCurrent ? `Contratado en ${storeName}` : `Se cambia desde ${storeName}`}
                  </div>
                ) : (<>
                {isOrgAdmin && !isCurrent && isPaid && (
                  <>
                    {isActive ? (
                      /* Already subscribed: go straight to checkout/portal for plan change */
                      <button
                        onClick={() => handleCheckout(plan.id)}
                        disabled={!!redirecting}
                        className={cn(
                          "w-full py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60",
                          isUpgrade
                            ? "bg-primary text-primary-foreground hover:bg-primary/90"
                            : "bg-muted text-foreground hover:bg-muted/80 border border-border",
                        )}
                      >
                        {redirecting === "checkout" ? "Redirigiendo..." : isUpgrade ? `Mejorar a ${plan.name}` : `Cambiar a ${plan.name}`}
                      </button>
                    ) : pendingPlanId === plan.id ? (
                      /* This plan is selected — show deselect option */
                      <button
                        onClick={() => { setPendingPlanId(null); setExtraUsers(0); setExtraDocs(0) }}
                        className="w-full py-2.5 rounded-xl text-sm font-semibold bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 transition-colors"
                      >
                        ✓ Seleccionado — cambiar
                      </button>
                    ) : (
                      /* Select this plan (shows extras panel below) */
                      <button
                        onClick={() => { setPendingPlanId(plan.id); setExtraUsers(0); setExtraDocs(0) }}
                        disabled={!!redirecting}
                        className={cn(
                          "w-full py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60",
                          isUpgrade
                            ? "bg-primary text-primary-foreground hover:bg-primary/90"
                            : "bg-muted text-foreground hover:bg-muted/80 border border-border",
                        )}
                      >
                        {isUpgrade ? `Mejorar a ${plan.name}` : `Cambiar a ${plan.name}`}
                      </button>
                    )}
                  </>
                )}
                {isOrgAdmin && isCurrent && isPaid && !hasStripeSub && (
                  pendingPlanId === plan.id ? (
                    <button
                      onClick={() => { setPendingPlanId(null); setExtraUsers(0); setExtraDocs(0) }}
                      className="w-full py-2.5 rounded-xl text-sm font-semibold bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 transition-colors"
                    >
                      ✓ Seleccionado — cambiar
                    </button>
                  ) : (
                    <button
                      onClick={() => { setPendingPlanId(plan.id); setExtraUsers(0); setExtraDocs(0) }}
                      disabled={!!redirecting}
                      className="w-full py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
                    >
                      {`Contratar ${plan.name}`}
                    </button>
                  )
                )}
                {isOrgAdmin && isCurrent && isPaid && hasStripeSub && (
                  <button
                    onClick={handlePortal}
                    disabled={!!redirecting}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium border border-border hover:bg-muted transition-colors disabled:opacity-60"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {redirecting === "portal" ? "Redirigiendo..." : "Gestionar facturación"}
                  </button>
                )}
                {isCurrent && !isPaid && (
                  <div className="py-2.5 text-center text-xs text-muted-foreground">Plan gratuito activo</div>
                )}
                {!isOrgAdmin && !isCurrent && isPaid && (
                  <div className="py-2.5 text-center text-xs text-muted-foreground">Solo el administrador puede cambiar el plan</div>
                )}
                </>)}
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Uso + Extras en dos columnas ──────────────────────────────────── */}
      <div className="grid lg:grid-cols-2 gap-6">

        {/* Uso actual */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
          <p className="text-sm font-semibold text-foreground">Uso actual</p>

          <div className="space-y-1">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-2 text-sm text-foreground">
                <Users className="w-4 h-4 text-muted-foreground" /> Usuarios
              </span>
              <span className="text-xs text-muted-foreground">máx. {billing?.maxUsers ?? "—"}</span>
            </div>
            <ProgressBar value={billing?.memberCount ?? 0} max={billing?.maxUsers ?? 1} danger />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-2 text-sm text-foreground">
                <FileText className="w-4 h-4 text-muted-foreground" /> Documentos (pool anual)
              </span>
              <span className="text-xs text-muted-foreground">disponibles</span>
            </div>
            <ProgressBar value={billing?.documentCount ?? 0} max={billing?.maxDocs ?? 250} danger />
          </div>

          {billing && (
            <BonusDocsCard
              extraPacks={billing.extraDocsQuantity}
              maxDocs={billing.maxDocs}
              used={billing.documentCount}
            />
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-2 text-sm text-foreground">
                <Building2 className="w-4 h-4 text-muted-foreground" /> Clientes y proveedores
              </span>
              <span className="text-xs text-muted-foreground">máx. {billing?.maxCompanies ?? "—"}</span>
            </div>
            <ProgressBar value={billing?.companyCount ?? 0} max={billing?.maxCompanies ?? 20} />
          </div>

          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            {[
              { label: "Plan", value: currentPlanId === "free" ? "Sin plan" : currentPlan.name },
              { label: "Documentos", value: currentPlan.docs.toLocaleString("es-ES") },
              { label: "Clientes y proveedores", value: currentPlan.records.toLocaleString("es-ES") },
            ].map(s => (
              <div key={s.label} className="bg-muted/50 rounded-xl p-3 text-center">
                <p className="text-sm font-bold text-foreground">{s.value}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Bonos sin suscripción: pago único, sin contratar un plan */}
        {isOrgAdmin && !showExtras && !storeName && !isActive && currentPlanId !== "free" && !billing?.paymentRequired && (
          <div ref={extrasRef} className="bg-card border border-border rounded-2xl p-6 flex flex-col scroll-mt-6">
            <div className="mb-5">
              <p className="text-sm font-semibold text-foreground">Comprar bonos de documentos</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Pago único, sin suscripción. Los documentos no caducan.
              </p>
            </div>
            <div className="flex-1">
              <AddonStepper
                label={ADDONS.extraDocs.label}
                sublabel={ADDONS.extraDocs.sublabel}
                value={docsOnly}
                onChange={v => setDocsOnly(Math.max(1, v))}
                price={ADDONS.extraDocs.priceLabel}
              />
            </div>
            <div className="mt-4 pt-4 border-t border-border space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>{docsOnly} bono{docsOnly !== 1 ? "s" : ""} × 250 docs</span>
                <span>{eur(docsOnly * ADDONS.extraDocs.price)} €</span>
              </div>
              <div className="flex justify-between font-semibold text-foreground">
                <span>Total a pagar hoy</span>
                <span>{eur(docsOnly * ADDONS.extraDocs.price * (1 + IVA))} € (IVA incl.)</span>
              </div>
            </div>
            <button
              onClick={handleBuyDocs}
              disabled={!!redirecting}
              className="mt-4 w-full py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-xl hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {redirecting === "checkout" ? "Redirigiendo..." : `Pagar ${eur(docsOnly * ADDONS.extraDocs.price * (1 + IVA))} €`}
            </button>
            <p className="mt-2 text-xs text-muted-foreground">
              Los usuarios adicionales son mensuales y van con un plan contratado: elige tu plan arriba para añadirlos.
            </p>
          </div>
        )}

        {/* Extras */}
        {isOrgAdmin && showExtras && (
          <div ref={extrasRef} className="bg-card border border-border rounded-2xl p-6 flex flex-col scroll-mt-6">
            <div className="mb-5">
              <p className="text-sm font-semibold text-foreground">
                {pendingPlan ? `Extras para el plan ${pendingPlan.name}` : "Extras"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {pendingPlan
                  ? "Añade usuarios o bonos de documentos a tu nuevo plan. Opcional."
                  : "Amplía tus límites en cualquier momento. Los cambios se prorratean."}
              </p>
            </div>

            {/* Already contracted — read-only info (only for active subscriptions) */}
            {isActive && (contractedUsers > 0 || contractedDocs > 0) && (
              <div className="mb-4 px-3 py-2.5 bg-muted/50 rounded-xl text-xs text-muted-foreground space-y-0.5">
                <p className="font-medium text-foreground text-[11px] uppercase tracking-wide mb-1">Actualmente contratado</p>
                {contractedUsers > 0 && <p>· {contractedUsers} usuario{contractedUsers !== 1 ? "s" : ""} adicional{contractedUsers !== 1 ? "es" : ""}</p>}
                {contractedDocs > 0 && <p>· {contractedDocs} bono{contractedDocs !== 1 ? "s" : ""} de documentos</p>}
              </div>
            )}

            <div className="flex-1">
              <AddonStepper
                label={ADDONS.extraUser.label}
                sublabel={ADDONS.extraUser.sublabel}
                value={extraUsers}
                onChange={setExtraUsers}
                price={ADDONS.extraUser.priceLabel}
              />
              <AddonStepper
                label={ADDONS.extraDocs.label}
                sublabel={ADDONS.extraDocs.sublabel}
                value={extraDocs}
                onChange={setExtraDocs}
                price={ADDONS.extraDocs.priceLabel}
              />
            </div>

            {/* Cost summary */}
            {(addonsChanged || pendingPlan) && (
              <div className="mt-4 pt-4 border-t border-border space-y-1.5 text-sm">

                {/* Plan line — only when buying a new plan */}
                {pendingPlan && (
                  <>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Resumen del pedido</p>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Plan {pendingPlan.name}</span>
                      <span>{eur(pendingPlan.price)} €/mes</span>
                    </div>
                  </>
                )}

                {/* Recurring extras */}
                {extraUsers > 0 && (
                  <>
                    {!pendingPlan && (
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {isActive ? "Cambio recurrente" : "Recurrente / mes"}
                      </p>
                    )}
                    <div className="flex justify-between text-muted-foreground">
                      <span>
                        {isActive
                          ? `+${extraUsers} usuario${extraUsers !== 1 ? "s" : ""} nuevo${extraUsers !== 1 ? "s" : ""}`
                          : `${extraUsers} usuario${extraUsers !== 1 ? "s" : ""} extra`}
                      </span>
                      <span>+{newUsersCost.toFixed(2).replace(".", ",")} €/mes</span>
                    </div>
                  </>
                )}

                {/* Total monthly */}
                {/* Prices are published without IVA; a new contract is charged 21 % on
                    top (lib/stripe-tax.ts), so the order shows base, IVA and total. */}
                {pendingPlan ? (
                  <>
                    <div className="flex justify-between text-muted-foreground pt-1 border-t border-border">
                      <span>Base mensual</span>
                      <span>{eur(totalCost)} €</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>IVA (21 %)</span>
                      <span>{eur(totalCost * IVA)} €</span>
                    </div>
                    <div className="flex justify-between font-semibold text-foreground">
                      <span>Total mensual</span>
                      <span>{eur(totalCost * (1 + IVA))} €</span>
                    </div>
                  </>
                ) : extraUsers > 0 && (
                  <div className="flex justify-between font-semibold text-foreground pt-1 border-t border-border">
                    <span>Nuevo total mensual</span>
                    <span>{eur(totalCost)} € + IVA</span>
                  </div>
                )}

                {/* One-time doc bonos */}
                {extraDocs > 0 && (() => {
                  const oneTimeCost = extraDocs * ADDONS.extraDocs.price
                  return (
                    <>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground pt-3">Pago único (hoy)</p>
                      <div className="flex justify-between text-muted-foreground">
                        <span>{extraDocs} bono{extraDocs !== 1 ? "s" : ""} × 250 docs</span>
                        <span>{oneTimeCost.toFixed(2).replace(".", ",")} €</span>
                      </div>
                      <div className="flex justify-between font-semibold text-foreground pt-1 border-t border-border">
                        <span>Total a cobrar hoy</span>
                        <span className="text-primary">{pendingPlan ? `${eur(oneTimeCost * (1 + IVA))} € (IVA incl.)` : `${eur(oneTimeCost)} € + IVA`}</span>
                      </div>
                    </>
                  )
                })()}
              </div>
            )}

            {/* Action buttons */}
            {pendingPlan ? (
              /* Pre-checkout: go to Stripe with selected plan + extras */
              <>
              {keepTrialUntil ? (
                <p className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-foreground">
                  <strong>Sigues en tu prueba gratuita.</strong> Se te pide la tarjeta, pero no se cobra nada hasta que acabe.
                  El primer cobro, de {eur(totalCost * (1 + IVA))} € (IVA incluido), será el {firstChargeDate} y después
                  cada mes. Si cancelas antes desde «Gestionar facturación» no se cobra nada; para seguir usando Archivum después tendrás que contratar un plan.
                </p>
              ) : null}
              <label className="mt-4 flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed cursor-pointer select-none">
                <input type="checkbox" checked={acceptsLegal} onChange={e => setAcceptsLegal(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-primary" />
                <span>
                  He leído y acepto los <Link href="/terminos" target="_blank" className="text-primary underline">Términos y condiciones de uso</Link> y
                  el <Link href="/encargo-tratamiento" target="_blank" className="text-primary underline">Contrato de encargo del tratamiento</Link>.
                  Acepto recibir las facturas del servicio en formato electrónico y solicito que el servicio comience
                  de inmediato; si soy consumidor y desisto en los 14 días siguientes, abonaré la parte proporcional del servicio prestado.
                </span>
              </label>
              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => handleCheckout(pendingPlan.id, extraUsers, extraDocs)}
                  disabled={!!redirecting || !acceptsLegal}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-xl hover:bg-primary/90 disabled:opacity-60 transition-colors"
                >
                  {redirecting === "checkout" ? "Redirigiendo..." : keepTrialUntil ? `Contratar · ${pendingPlan.name} (sin cobro hasta el ${firstChargeDate})` : `Contratar y pagar · ${pendingPlan.name}`}
                </button>
                <button
                  onClick={() => { setPendingPlanId(null); setExtraUsers(0); setExtraDocs(0) }}
                  className="px-4 py-2.5 border border-border text-sm rounded-xl hover:bg-muted transition-colors"
                >
                  Cancelar
                </button>
              </div>
              {!acceptsLegal && !redirecting && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Marca la casilla de los términos para activar el botón de pago.
                </p>
              )}
              </>
            ) : addonsChanged && isActive ? (
              /* Active subscription: save addon changes */
              <div className="mt-4 flex items-center gap-2">
                <button onClick={handleSaveAddons} disabled={saving}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-xl hover:bg-primary/90 disabled:opacity-60 transition-colors">
                  {saving ? "Aplicando cambios..." : "Confirmar y aplicar"}
                </button>
                <button
                  onClick={() => { setExtraUsers(0); setExtraDocs(0); setAddonMsg(null) }}
                  className="px-4 py-2.5 border border-border text-sm rounded-xl hover:bg-muted transition-colors">
                  Cancelar
                </button>
              </div>
            ) : addonsChanged && !isActive && !pendingPlan ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Selecciona un plan de pago para activar estos extras.
              </p>
            ) : null}

            {addonMsg && (
              <p className={cn("mt-3 text-xs", addonMsg.startsWith("Error") ? "text-destructive" : "text-emerald-600")}>
                {addonMsg}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
