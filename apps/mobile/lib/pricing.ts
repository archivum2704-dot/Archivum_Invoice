/**
 * Archivum — Pricing constants (mobile mirror of apps/web/lib/pricing.ts)
 * Keep in sync with the web version (planes del 17 dic 2026: documentos como
 * capacidad acumulada; «records» = fichas activas de clientes y proveedores;
 * Básico sin pedidos, albaranes ni inventario).
 */

export const PLANS = {
  free:     { id: "free",     name: "Sin plan", price: 0,     priceLabel: "0 €",               docs: 250,  records: 1,    users: 1, orders: false, inventory: false },
  basico:   { id: "basico",   name: "Básico",   price: 7.99,  priceLabel: "7,99 €/mes + IVA",  docs: 250,  records: 60,   users: 1, orders: false, inventory: false },
  starter:  { id: "starter",  name: "Starter",  price: 14.99, priceLabel: "14,99 €/mes + IVA", docs: 900,  records: 240,  users: 2, orders: true,  inventory: true },
  business: { id: "business", name: "Business", price: 19.99, priceLabel: "19,99 €/mes + IVA", docs: 2400, records: 600,  users: 2, orders: true,  inventory: true },
  pro:      { id: "pro",      name: "Pro",      price: 24.99, priceLabel: "24,99 €/mes + IVA", docs: 5400, records: 1200, users: 2, orders: true,  inventory: true },
} as const;

export type PlanId = keyof typeof PLANS;

export const ADDONS = {
  extraDocs: {
    label: "Bono 250 documentos extra",
    sublabel: "Pago único · sin caducidad",
    price: 4.99,
    priceLabel: "4,99 € + IVA",
    docs: 250,
  },
  extraUser: {
    label: "Usuario adicional (miembro)",
    sublabel: "Por usuario / mes",
    price: 4.99,
    priceLabel: "4,99 €/mes + IVA",
  },
} as const;

// ── Entitlements ─────────────────────────────────────────────────────────────

/**
 * The billing columns every limit is derived from.
 *
 * plan and status are required, not optional: a caller that forgets to select
 * subscription_plan would otherwise fall through to the free tier and quietly
 * report the wrong limit — which is exactly how the clients screen came to
 * show "1/1" on a Pro organization. Missing them is now a compile error.
 */
export type BillingRow = {
  subscription_plan: string | null
  subscription_status: string | null
  extra_users_quantity?: number | null
  extra_docs_quantity?: number | null
  extra_companies_quantity?: number | null
  /** End of the free trial; once past, a trial no longer counts as active. */
  trial_ends_at?: string | null
}

export type Entitlements = {
  planId: PlanId
  /** Pedidos y albaranes (no en Básico). */
  hasOrders: boolean
  /** Inventario (no en Básico). */
  hasInventory: boolean
  /** The plan is in force (paid and current, or granted by an admin). */
  isActive: boolean
  maxUsers: number
  maxDocs: number
  maxCompanies: number
}

/** Platform admins are never capped; a number, not Infinity, so it renders. */
export const UNLIMITED = 999_999

/** Statuses that mean the plan is in force right now. */
const ACTIVE_STATUSES = ['active', 'trialing']

/**
 * Cifras que los textos traducidos interpolan ({{starterPrice}}, {{userPrice}},
 * {{paidUsers}}, {{minClients}}, {{maxClients}}, {{basicoPrice}}). Salen de aquí y no se escriben en los
 * ficheros de idioma: los avisos de límite llegaron a anunciar «2 €/usuario»
 * meses después de que el precio fuera otro.
 */
export function pricingParams(lang: string) {
  const money = (n: number) => (lang.startsWith("en") ? n.toFixed(2) : n.toFixed(2).replace(".", ","))
  return {
    starterPrice: money(PLANS.starter.price),
    userPrice: money(ADDONS.extraUser.price),
    paidUsers: PLANS.starter.users,
    minClients: PLANS.basico.records.toLocaleString(lang),
    maxClients: PLANS.pro.records.toLocaleString(lang),
    basicoPrice: money(PLANS.basico.price),
  }
}

/**
 * The single definition of what an organization is entitled to.
 *
 * Everything — the counters on screen and the checks that refuse a create —
 * must read its limits from here. They used to be worked out in three places
 * with three different rules: one required a Stripe subscription, one only
 * looked at the status, and one ignored both. An organization on a
 * hand-granted plan was told it had 2 user slots and then refused the second.
 *
 * A Stripe subscription is deliberately *not* required: plans granted from the
 * admin panel are just as real. What makes that safe is that the billing
 * columns are writable only by the service role and platform admins — see the
 * protect_billing_columns trigger.
 */
export function resolveEntitlements(
  org: BillingRow | null | undefined,
  opts: { isPlatformAdmin?: boolean } = {},
): Entitlements {
  const planId = ((org?.subscription_plan ?? 'free') as PlanId) in PLANS
    ? (org?.subscription_plan ?? 'free') as PlanId
    : 'free'

  // A trial whose end date has passed is over even before the daily cron
  // (/api/cron/mark-overdue) moves the organization back to the free plan.
  const trialOver =
    org?.subscription_status === 'trialing' &&
    !!org?.trial_ends_at && new Date(org.trial_ends_at).getTime() < Date.now()

  const isActive =
    planId !== 'free' && ACTIVE_STATUSES.includes(org?.subscription_status ?? '') && !trialOver

  if (opts.isPlatformAdmin) {
    return { planId, isActive: true, hasOrders: true, hasInventory: true, maxUsers: UNLIMITED, maxDocs: UNLIMITED, maxCompanies: UNLIMITED }
  }

  const plan = PLANS[planId] ?? PLANS.free
  const extraUsers     = org?.extra_users_quantity ?? 0
  const extraDocs      = org?.extra_docs_quantity ?? 0
  const extraCompanies = org?.extra_companies_quantity ?? 0

  // An inactive plan falls back to the free allowance rather than to zero, so
  // an expired subscription keeps read access and the free tier's limits.
  if (!isActive) {
    return {
      planId,
      isActive: false,
      hasOrders: plan.orders,
      hasInventory: plan.inventory,
      maxUsers: PLANS.free.users,
      maxDocs: PLANS.free.docs,
      maxCompanies: PLANS.free.records,
    }
  }

  return {
    planId,
    isActive: true,
    hasOrders: plan.orders,
    hasInventory: plan.inventory,
    maxUsers: plan.users + extraUsers,
    maxDocs: plan.docs + extraDocs * ADDONS.extraDocs.docs,
    maxCompanies: plan.records + extraCompanies,
  }
}

// ── Prueba terminada: hay que pagar (espejo de apps/web/lib/pricing.ts) ─────

export type PaymentGateRow = {
  subscription_plan: string | null
  subscription_status: string | null
  trial_ends_at?: string | null
  stripe_subscription_id?: string | null
}

/**
 * Si la organización tiene que contratar un plan para seguir usando la app.
 * No hay plan gratuito (17 dic 2026): tras los 30 días de prueba del registro
 * hay que pagar. El plan 'free' es el estado en que queda la organización al
 * acabar la prueba sin contratar. Los administradores de la plataforma nunca
 * quedan bloqueados.
 */
export function paymentRequired(
  org: PaymentGateRow | null | undefined,
  opts: { isPlatformAdmin?: boolean } = {},
): boolean {
  if (!org || opts.isPlatformAdmin) return false
  const plan = org.subscription_plan ?? 'free'
  if (plan === 'free') return true
  return (
    org.subscription_status === 'trialing' &&
    !org.stripe_subscription_id &&
    !!org.trial_ends_at && new Date(org.trial_ends_at).getTime() < Date.now()
  )
}

// ── Documentos extra de bonos (17 dic 2026) ─────────────────────────────────

/**
 * Reparte el uso de documentos entre el plan y los bonos comprados. Primero
 * se gastan los documentos del plan; los de los bonos solo cuando estos se
 * agotan. maxDocs es la capacidad total (resolveEntitlements) y used los
 * documentos guardados.
 */
export function bonusDocsUsage(extraPacks: number | null | undefined, maxDocs: number, used: number) {
  const packs = Math.max(0, extraPacks ?? 0);
  const total = packs * ADDONS.extraDocs.docs;
  const planCapacity = Math.max(0, maxDocs - total);
  const spent = Math.min(total, Math.max(0, used - planCapacity));
  return { packs, total, spent, left: total - spent, planCapacity };
}
