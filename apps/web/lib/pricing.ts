/**
 * Archivum — Pricing constants (single source of truth)
 *
 * Planes que se venden (landing del cliente, 17 dic 2026; no hay plan gratuito):
 *   basico   →  7,99 €/mes · 1 usuario ·   60 clientes/proveedores ·   250 documentos
 *   starter  → 14,99 €/mes · 2 usuarios ·  240 clientes/proveedores ·   900 documentos
 *   business → 19,99 €/mes · 2 usuarios ·  600 clientes/proveedores · 2.400 documentos
 *   pro      → 24,99 €/mes · 2 usuarios · 1.200 clientes/proveedores · 5.400 documentos
 *
 * Los documentos son capacidad acumulada: cuántos puede tener guardados la
 * organización (más 250 por bono), no una cuota mensual ni anual. Borrar uno
 * libera su hueco. «Registros» son las fichas de clientes y proveedores.
 * Básico no incluye pedidos, albaranes ni inventario (orders/inventory).
 *
 * Add-ons:
 *   Bono 250 docs extra → 4,99 € (pago único, sin caducidad)
 *   Usuario extra (miembro) → 4,99 €/mes
 *
 * Al registrarse: 30 días con acceso completo, sin tarjeta. Después, para
 * seguir usando Archivum hay que contratar un plan (paymentRequired, más abajo).
 *
 * PLANS.free sigue existiendo solo como estado interno: es el plan en el que
 * queda una organización cuya prueba terminó sin contratar (y el de las
 * cuentas antiguas). No se muestra ni se vende.
 *
 * Los mismos números están en apps/mobile/lib/pricing.ts y en la función SQL
 * org_plan_limits (migración 20261217_planes_basico.sql): cambiarlos juntos.
 *
 * Roles de usuario:
 *   admin  → acceso completo a todas las carpetas y documentos
 *   gestor → acceso de solo lectura/descarga a las carpetas que el admin autorice
 */

const BASE_FEATURES = ["Facturación y archivo documental"] as const
const FULL_FEATURES = ["Facturación y archivo documental", "Pedidos y albaranes", "Gestión de inventario"] as const

export const PLANS = {
  free: {
    id: "free",
    name: "Sin plan",
    price: 0,
    priceLabel: "0 €",
    priceSuffix: "",
    docs: 250,
    records: 1,
    users: 1,
    orders: false,
    inventory: false,
    highlight: false,
    badge: null,
    description: "Sin plan contratado.",
    features: [] as readonly string[],
  },
  basico: {
    id: "basico",
    name: "Básico",
    price: 7.99,
    priceLabel: "7,99 €",
    priceSuffix: "/mes + IVA",
    docs: 250,
    records: 60,
    users: 1,
    orders: false,
    inventory: false,
    highlight: false,
    badge: null,
    description: "Para facturar y organizar tus documentos.",
    features: [
      "60 registros activos de clientes y proveedores",
      "250 documentos de capacidad acumulada",
      "1 usuario incluido",
      ...BASE_FEATURES,
    ] as readonly string[],
  },
  starter: {
    id: "starter",
    name: "Starter",
    price: 14.99,
    priceLabel: "14,99 €",
    priceSuffix: "/mes + IVA",
    docs: 900,
    records: 240,
    users: 2,
    orders: true,
    inventory: true,
    highlight: false,
    badge: null,
    description: "Para organizar también pedidos y stock.",
    features: [
      "240 registros activos de clientes y proveedores",
      "900 documentos de capacidad acumulada",
      "2 usuarios incluidos",
      ...FULL_FEATURES,
    ] as readonly string[],
  },
  business: {
    id: "business",
    name: "Business",
    price: 19.99,
    priceLabel: "19,99 €",
    priceSuffix: "/mes + IVA",
    docs: 2400,
    records: 600,
    users: 2,
    orders: true,
    inventory: true,
    highlight: true,
    badge: "Más capacidad",
    description: "Para negocios con más clientes y documentos.",
    features: [
      "600 registros activos de clientes y proveedores",
      "2.400 documentos de capacidad acumulada",
      "2 usuarios incluidos",
      ...FULL_FEATURES,
    ] as readonly string[],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 24.99,
    priceLabel: "24,99 €",
    priceSuffix: "/mes + IVA",
    docs: 5400,
    records: 1200,
    users: 2,
    orders: true,
    inventory: true,
    highlight: false,
    badge: null,
    description: "Para un mayor volumen de gestión.",
    features: [
      "1.200 registros activos de clientes y proveedores",
      "5.400 documentos de capacidad acumulada",
      "2 usuarios incluidos",
      ...FULL_FEATURES,
    ] as readonly string[],
  },
} as const

export type PlanId = keyof typeof PLANS

/** Los planes que se muestran y se venden (landing, facturación). */
export const PAID_PLANS = [PLANS.basico, PLANS.starter, PLANS.business, PLANS.pro] as const

// ── Prueba gratuita ──────────────────────────────────────────────────────────

/**
 * Días de prueba al contratar por primera vez, con tarjeta. El plan Pro da 30;
 * Stripe cobra solo al acabar, y si se cancela antes o el cobro falla la
 * suscripción termina y la organización queda bloqueada hasta que contrate
 * (paymentRequired, al final de este fichero).
 */
export const TRIAL_DAYS: Record<Exclude<PlanId, "free">, number> = {
  basico: 7,
  starter: 7,
  business: 7,
  pro: 30,
}

/**
 * Una organización solo tiene una prueba. trial_ends_at se conserva al
 * cancelar, y es lo que lo recuerda: stripe_subscription_id se borra al
 * terminar la suscripción, así que mirarlo a él regalaba una prueba nueva a
 * quien cancelaba y volvía a contratar.
 */
export function isTrialAvailable(org: { stripe_subscription_id?: string | null; trial_ends_at?: string | null } | null | undefined) {
  return !org?.stripe_subscription_id && !org?.trial_ends_at
}

/** Add-ons (precios fijos) */
export const ADDONS = {
  extraDocs: {
    label: "Bono 250 documentos extra",
    sublabel: "Pago único · sin caducidad",
    description: "Amplía la capacidad de tu archivo sin cambiar de plan. Los bonos comprados se conservan aunque cambies de plan.",
    price: 4.99,
    priceLabel: "4,99 € + IVA",
    docs: 250,
  },
  extraUser: {
    label: "Usuario adicional (miembro)",
    sublabel: "Suscripción mensual",
    description: "Añade miembros a tu equipo y gestiona sus permisos desde la cuenta administradora.",
    price: 4.99,
    priceLabel: "4,99 €/mes + IVA",
  },
} as const

/** FAQ entries shown in pricing sections (textos de la landing del cliente, 17 dic 2026) */
export const PRICING_FAQ = [
  {
    q: "¿Hay un plan gratuito?",
    a: `No. Puedes probar Archivum durante ${TRIAL_DAYS.pro} días con acceso completo a la herramienta. Después de la prueba, necesitas contratar un plan de pago para seguir usándola.`,
  },
  {
    q: `¿Qué ocurre cuando terminan mis ${TRIAL_DAYS.pro} días de prueba?`,
    a: "Si no contratas un plan, la cuenta queda en pausa hasta que lo hagas. No se borra nada: en cuanto contratas, recuperas todo lo que habías creado.",
  },
  {
    q: "¿Los límites de documentos se renuevan cada mes o cada año?",
    a: "No. Cada plan incluye una capacidad acumulada de documentos. Es el número máximo de documentos que puedes tener almacenados con la capacidad de tu plan, más los bonos que hayas comprado.",
  },
  {
    q: "¿Qué sucede cuando alcanzo el límite de documentos?",
    a: "Podrás seguir consultando y descargando tus documentos, pero no subir otros nuevos. Puedes pasar a un plan superior o, si prefieres mantener tu plan, comprar un bono de 250 documentos extra.",
  },
  {
    q: "¿Cómo funcionan los bonos de 250 documentos extra?",
    a: `Cada bono cuesta ${ADDONS.extraDocs.priceLabel} en un único pago y añade capacidad para 250 documentos. No caduca y se conserva aunque cambies de plan.`,
  },
  {
    q: "¿Qué significa «registros activos» de clientes y proveedores?",
    a: "Es el número de fichas de clientes y proveedores que puedes mantener activas en Archivum. No es un límite de altas por mes ni por año.",
  },
  {
    q: "¿Puedo añadir usuarios a mi equipo?",
    a: `Sí. Puedes contratar usuarios adicionales por ${ADDONS.extraUser.priceLabel} por usuario. El administrador controla los accesos y permisos de los miembros.`,
  },
  {
    q: "¿Puedo cancelar mi suscripción cuando quiera?",
    a: "Sí. Puedes cancelar sin penalización. Al finalizar el periodo de suscripción vigente, tendrás 15 días para descargar toda la información archivada. Transcurrido ese plazo, la descarga dejará de estar disponible.",
  },
] as const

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
  /** Pedidos, albaranes e inventario (no en Básico). */
  hasOrders: boolean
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

// ── Prueba terminada: hay que pagar ──────────────────────────────────────────

export type PaymentGateRow = {
  subscription_plan: string | null
  subscription_status: string | null
  trial_ends_at?: string | null
  stripe_subscription_id?: string | null
}

/**
 * Si la organización tiene que contratar un plan para seguir usando la app.
 *
 * Decisión del 17 de diciembre de 2026: no hay plan gratuito. Quien se
 * registra tiene 30 días de Pro y, al acabar, o contrata o la cuenta queda
 * bloqueada (sin borrar nada) hasta que lo haga. Es así cuando:
 *   - la organización está en el plan 'free' (el cron mark-overdue la deja
 *     ahí al acabar la prueba; también las cuentas antiguas), o
 *   - la prueba del registro ya ha vencido y el cron aún no ha pasado.
 *
 * No cubre las suscripciones canceladas o impagadas: esas siguen su propio
 * camino (aviso, solo lectura y borrado a los 15 días, en (protected)/layout).
 * Los administradores de la plataforma nunca quedan bloqueados.
 */
export function paymentRequired(
  org: PaymentGateRow | null | undefined,
  opts: { isPlatformAdmin?: boolean } = {},
): boolean {
  if (!org || opts.isPlatformAdmin) return false
  const plan = org.subscription_plan ?? 'free'
  if (plan === 'free') return true
  const signupTrialOver =
    org.subscription_status === 'trialing' &&
    !org.stripe_subscription_id &&
    !!org.trial_ends_at && new Date(org.trial_ends_at).getTime() < Date.now()
  return signupTrialOver
}

// ── Documentos extra de bonos (17 dic 2026) ─────────────────────────────────

/**
 * Reparte el uso de documentos entre el plan y los bonos comprados. Primero
 * se gastan los documentos del plan; los de los bonos solo cuando estos se
 * agotan. maxDocs es la capacidad total (resolveEntitlements) y used los
 * documentos guardados.
 */
export function bonusDocsUsage(extraPacks: number | null | undefined, maxDocs: number, used: number) {
  const packs = Math.max(0, extraPacks ?? 0)
  const total = packs * ADDONS.extraDocs.docs
  const planCapacity = Math.max(0, maxDocs - total)
  const spent = Math.min(total, Math.max(0, used - planCapacity))
  return { packs, total, spent, left: total - spent, planCapacity }
}
