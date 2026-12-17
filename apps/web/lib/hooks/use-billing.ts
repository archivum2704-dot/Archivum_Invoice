import useSWR from 'swr'

export interface BillingStatus {
  plan:                'free' | 'basico' | 'starter' | 'business' | 'pro'
  subscriptionStatus:  'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid' | 'incomplete' | 'paused'
  trialEndsAt:         string | null
  /** No ha tenido nunca una prueba: la primera contratación la incluye. */
  trialAvailable:      boolean
  currentPeriodEnd:    string | null
  extraUsersQuantity:  number
  extraDocsQuantity:   number
  extraCompaniesQuantity: number
  documentCount:       number
  memberCount:         number
  companyCount:        number
  maxUsers:            number
  maxDocs:             number
  /** Pedidos y albaranes (no en Básico). */
  hasOrders?:          boolean
  /** Inventario (no en Básico). */
  hasInventory?:       boolean
  maxCompanies:        number
  hasSubscription:     boolean
  hasCustomer:         boolean
  hasStripeSubscription: boolean
  /** 'app_store' | 'play_store' when the plan is paid through a store. */
  billingStore?: 'app_store' | 'play_store' | null
  isAdmin:             boolean
  /** La prueba terminó sin contratar: hay que elegir un plan para seguir. */
  paymentRequired?:    boolean
}

async function fetchBilling(orgId: string): Promise<BillingStatus> {
  const res = await fetch(`/api/billing/status?orgId=${orgId}`)
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export function useBilling(orgId: string | null) {
  const { data, error, isLoading, mutate } = useSWR(
    orgId ? ['billing', orgId] : null,
    () => fetchBilling(orgId!),
    { revalidateOnFocus: true, refreshInterval: 30_000 },
  )
  return { billing: data ?? null, loading: isLoading, error, mutate }
}
