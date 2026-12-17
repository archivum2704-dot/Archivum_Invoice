import type Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isMissingStripeObject } from '@/lib/stripe'

/**
 * El cliente de Stripe de la organización, o uno nuevo si no tiene.
 *
 * Un id guardado mientras la web usaba las claves de pruebas no existe en la
 * cuenta real (paso a real, 16 dic 2026): se crea uno nuevo en vez de fallar
 * con «No such customer». El id nuevo se guarda en la organización.
 */
export async function getOrCreateCustomer(
  stripe: Stripe,
  admin: SupabaseClient,
  org: { id: string; name: string | null; stripe_customer_id: string | null },
  email: string | null | undefined,
): Promise<string> {
  let customerId = org.stripe_customer_id
  if (customerId) {
    try {
      const existing = await stripe.customers.retrieve(customerId)
      if ('deleted' in existing && existing.deleted) customerId = null
    } catch (err) {
      if (!isMissingStripeObject(err)) throw err
      console.warn(`[stripe-customer] customer ${customerId} not found for org ${org.id}; creating a new one`)
      customerId = null
    }
  }
  if (customerId) return customerId

  const customer = await stripe.customers.create({
    email: email ?? undefined,
    name: org.name ?? undefined,
    metadata: { org_id: org.id },
  })
  await admin.from('organizations').update({ stripe_customer_id: customer.id }).eq('id', org.id)
  return customer.id
}
