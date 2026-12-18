import type { PlanId } from "@/lib/pricing";

/**
 * Productos que se venden dentro de la app (Google Play; App Store más
 * adelante). Copia de apps/web/lib/store-billing.ts: los mismos ID se crean en
 * Play Console y RevenueCat, y el webhook de la web los traduce a un plan. Si
 * se cambia uno aquí, hay que cambiarlo allí, y al revés.
 *
 * En Google Play cada suscripción tiene un plan base mensual con ID
 * `mensual`; RevenueCat lo devuelve pegado al producto
 * («archivum.pro.mensual:mensual»).
 */
export const STORE_PLAN_PRODUCTS: Record<string, Exclude<PlanId, "free">> = {
  "archivum.basico.mensual":   "basico",
  "archivum.starter.mensual":  "starter",
  "archivum.business.mensual": "business",
  "archivum.pro.mensual":      "pro",
};

/** Orden en que se muestran los planes. */
export const STORE_PLAN_ORDER: Exclude<PlanId, "free">[] = ["basico", "starter", "business", "pro"];

/** Bono de 250 documentos, compra única (consumible). */
export const STORE_DOCS_PACK_PRODUCT = "archivum.bono.250docs";

/** ID del producto de tienda (sin el plan base) de un plan. */
export function storeProductForPlan(plan: string): string | null {
  return Object.keys(STORE_PLAN_PRODUCTS).find(k => STORE_PLAN_PRODUCTS[k] === plan) ?? null;
}

/** El plan de un producto de tienda; acepta «producto:planbase». */
export function planForStoreProduct(productId: string | null | undefined): Exclude<PlanId, "free"> | null {
  if (!productId) return null;
  return STORE_PLAN_PRODUCTS[productId.split(":")[0]] ?? null;
}
