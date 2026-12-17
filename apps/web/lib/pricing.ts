/**
 * Archivum — Pricing constants (single source of truth)
 *
 * Planes que se venden (no hay plan gratuito; 17 dic 2026):
 *   starter  → 14,99 €/mes · 2 usuarios (admin+gestor) · 75  docs/mes (900/año  · 1,8 GB)
 *   business → 19,99 €/mes · 2 usuarios (admin+gestor) · 200 docs/mes (2.400/año · 4,8 GB)
 *   pro      → 24,99 €/mes · 2 usuarios (admin+gestor) · 450 docs/mes (5.400/año · 10,8 GB)
 *
 * Add-ons:
 *   Bono 250 docs extra → 4,99 € (pago único, sin caducidad · max 0,5 GB)
 *   Usuario extra (miembro) → 4,99 €/mes
 *
 * Al registrarse: 30 días de Pro gratis, sin tarjeta. Después, para seguir
 * usando Archivum hay que contratar un plan (paymentRequired, más abajo).
 *
 * PLANS.free sigue existiendo solo como estado interno: es el plan en el que
 * queda una organización cuya prueba terminó sin contratar (y el de las
 * cuentas antiguas). No se muestra ni se vende; esas cuentas quedan
 * bloqueadas hasta que contraten.
 *
 * Roles de usuario:
 *   admin  → acceso completo a todas las carpetas y documentos
 *   gestor → acceso de solo lectura/descarga a las carpetas que el admin autorice
 */

export const PLANS = {
  free: {
    id: "free",
    name: "Gratuito",
    price: 0,
    priceLabel: "0 €",
    priceSuffix: "para siempre",
    docsPerMonth: 20,
    docsPerYear: 250,
    storageGB: 0.5,
    users: 1,
    highlight: false,
    badge: null,
    description: "Para empezar a ordenar tu documentación sin coste.",
    features: [
      "1 usuario incluido",
      "20 documentos/mes · 250/año (0,5 GB)",
      "Facturas, albaranes, pedidos, recibos",
      "Búsqueda avanzada y filtros",
      "Exportación CSV y Excel",
      "Flujo Pedido → Albarán → Factura",
    ],
  },
  starter: {
    id: "starter",
    name: "Starter",
    price: 14.99,
    priceLabel: "14,99 €",
    priceSuffix: "/ mes + IVA",
    docsPerMonth: 75,
    docsPerYear: 900,
    storageGB: 1.8,
    users: 2,
    highlight: false,
    badge: null,
    description: "Para autónomos y pequeños negocios que empiezan a crecer.",
    features: [
      "2 usuarios incluidos (admin + gestor)",
      "75 documentos/mes · 900/año (1,8 GB)",
      "Facturas, albaranes, pedidos, recibos",
      "Búsqueda avanzada, exportación CSV y Excel",
      "Usuarios extra (miembro): 4,99 €/mes",
      "Bono 250 docs adicionales: 4,99 €",
      "Soporte por correo",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    price: 19.99,
    priceLabel: "19,99 €",
    priceSuffix: "/ mes + IVA",
    docsPerMonth: 200,
    docsPerYear: 2400,
    storageGB: 4.8,
    users: 2,
    highlight: true,
    badge: "MÁS POPULAR",
    description: "Para pymes con volumen documental medio y varios gestores.",
    features: [
      "2 usuarios incluidos (admin + gestor)",
      "200 documentos/mes · 2.400/año (4,8 GB)",
      "Todo lo del plan Starter",
      "Usuarios extra (miembro): 4,99 €/mes",
      "Bono 250 docs adicionales: 4,99 €",
      "Soporte prioritario",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 24.99,
    priceLabel: "24,99 €",
    priceSuffix: "/ mes + IVA",
    docsPerMonth: 450,
    docsPerYear: 5400,
    storageGB: 10.8,
    users: 2,
    highlight: false,
    badge: null,
    description: "Para pymes con alto volumen documental y máxima capacidad.",
    features: [
      "2 usuarios incluidos (admin + gestor)",
      "450 documentos/mes · 5.400/año (10,8 GB)",
      "Todo lo del plan Business",
      "Usuarios extra (miembro): 4,99 €/mes",
      "Bono 250 docs adicionales: 4,99 €",
      "Soporte prioritario + gestor de cuenta",
    ],
  },
} as const

export type PlanId = keyof typeof PLANS

/** Los planes que se muestran y se venden (landing, facturación). */
export const PAID_PLANS = [PLANS.starter, PLANS.business, PLANS.pro] as const

// ── Prueba gratuita ──────────────────────────────────────────────────────────

/**
 * Días de prueba al contratar por primera vez, con tarjeta. El plan Pro da 30;
 * Stripe cobra solo al acabar, y si se cancela antes o el cobro falla la
 * suscripción termina y la organización queda bloqueada hasta que contrate
 * (paymentRequired, al final de este fichero).
 */
export const TRIAL_DAYS: Record<Exclude<PlanId, "free">, number> = {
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
    sublabel: "Pago único · sin caducidad · máx. 0,5 GB",
    price: 4.99,
    priceLabel: "4,99 € + IVA",
    docs: 250,
  },
  extraUser: {
    label: "Usuario adicional (miembro)",
    sublabel: "Por usuario / mes · acceso controlado por el admin",
    price: 4.99,
    priceLabel: "4,99 €/mes + IVA",
  },
} as const

/** FAQ entries shown in pricing sections */
export const PRICING_FAQ = [
  {
    q: "¿Los documentos no usados del mes se pierden?",
    a: "No. La cuota no consumida se acumula. Si tienes 75 docs/mes y solo subes 50, el próximo mes podrás subir 100.",
  },
  {
    q: "¿El bono de documentos extra caduca?",
    a: "No. Los 250 documentos del bono no tienen fecha de caducidad. Se descuentan a medida que los vas usando.",
  },
  {
    q: "¿Qué puede hacer el usuario gestor?",
    a: "El gestor solo puede ver y descargar documentos de las carpetas que el administrador le autorice expresamente. No puede subir, editar ni eliminar nada.",
  },
  {
    q: "¿Puedo cancelar en cualquier momento?",
    a: "Sí, sin permanencia ni penalización. Al cancelar tienes 15 días para descargar tus documentos antes de que la cuenta se elimine.",
  },
  {
    q: "¿Cómo funciona la prueba gratuita?",
    a: `Al registrarte tienes el plan Pro completo durante ${TRIAL_DAYS.pro} días, sin tarjeta. Si contratas un plan durante la prueba, no se cobra nada hasta que termine.`,
  },
  {
    q: "¿Qué pasa al acabar los 30 días?",
    a: "Para seguir usando Archivum tienes que contratar uno de los planes. Hasta entonces la cuenta queda en pausa: no se borra nada y, en cuanto contratas, recuperas todo lo que habías creado.",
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

/** Clients (companies) allowed on a paid plan before add-ons. */
const PAID_BASE_COMPANIES = 20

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
    return { planId, isActive: true, maxUsers: UNLIMITED, maxDocs: UNLIMITED, maxCompanies: UNLIMITED }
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
      maxUsers: PLANS.free.users,
      maxDocs: PLANS.free.docsPerYear,
      maxCompanies: 1,
    }
  }

  return {
    planId,
    isActive: true,
    maxUsers: plan.users + extraUsers,
    maxDocs: plan.docsPerYear + extraDocs * ADDONS.extraDocs.docs,
    maxCompanies: PAID_BASE_COMPANIES + extraCompanies,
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
