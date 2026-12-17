import Stripe from 'stripe'
import { PLANS, type PlanId } from '@/lib/pricing'

let _stripe: Stripe | null = null

export function getStripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY
    if (!key) throw new Error('STRIPE_SECRET_KEY is not set')
    _stripe = new Stripe(key, { apiVersion: '2026-04-22.dahlia' as any })
  }
  return _stripe
}

// Price lookup keys — must match exactly what you set in Stripe Dashboard
// Plans:  archivum_basico_monthly | archivum_starter_monthly | archivum_business_monthly | archivum_pro_monthly
// Addons: archivum_extra_users_monthly | archivum_extra_docs_onetime
export const PRICES = {
  basico:        'archivum_basico_monthly',          //  7,99 €/mes · 1 user  · 250 docs
  starter:       'archivum_starter_monthly',         // 14,99 €/mes · 2 users · 900 docs
  business:      'archivum_business_monthly',        // 19,99 €/mes · 2 users · 2.400 docs
  pro:           'archivum_pro_monthly',             // 24,99 €/mes · 2 users · 5.400 docs
  extraUsers:    'archivum_extra_users_monthly',     // 4,99 €/user/mes (miembro)
  extraDocs:     'archivum_extra_docs_onetime',      // 4,99 € · bono 250 docs (pago único)
  // Kept for backward compatibility with existing subscriptions (no longer sold)
  extraCompanies: 'archivum_extra_companies_monthly',
} as const

/**
 * Stripe no encuentra el cliente o la suscripción. Pasa con los ids guardados
 * mientras la web usaba las claves de pruebas: al pasar a modo real (16 dic
 * 2026) esos ids no existen en la cuenta real y cualquier cobro fallaba con
 * «No such customer».
 */
export function isMissingStripeObject(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === 'resource_missing'
}

export type SubscriptionStatus =
  | 'trialing' | 'active' | 'past_due'
  | 'canceled' | 'unpaid' | 'incomplete' | 'paused'

export function isSubscriptionActive(status: SubscriptionStatus) {
  return status === 'active' || status === 'trialing'
}

/**
 * Returns the doc and user limits for a given plan + addons.
 * docsPerPack = 250 (new bono size)
 */
export function computeLimits(extraUsers: number, extraDocs: number, extraCompanies = 0) {
  // We read base limits from PLANS so pricing.ts remains the single source of truth.
  // At runtime we don't know which plan is active here, so callers should use
  // PLANS[planId].docs / PLANS[planId].users directly.
  // This helper only computes the DELTA from addons.
  return {
    extraUsersDelta: extraUsers,
    extraDocsDelta:  extraDocs * 250,     // 250 docs per bono
    extraCompaniesDelta: extraCompanies,  // legacy, kept for DB compat
  }
}

/** Full limits for a plan + addons combo */
export function planLimits(planId: PlanId, extraUsers: number, extraDocs: number) {
  const plan = PLANS[planId] ?? PLANS.free
  return {
    maxUsers: plan.users + extraUsers,
    maxDocs: plan.docs + extraDocs * 250,  // capacidad acumulada
  }
}
