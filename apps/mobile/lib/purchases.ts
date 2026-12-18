import { Linking, Platform } from "react-native";
import Purchases, { type PurchasesStoreProduct } from "react-native-purchases";
import { APP_URL } from "@/lib/config";
import { STORE_DOCS_PACK_PRODUCT, STORE_PLAN_PRODUCTS } from "@/lib/store-billing";

/**
 * Compras dentro de la app con Google Play Billing, a través de RevenueCat
 * (react-native-purchases).
 *
 * - Quien compra es la **organización**: se entra en RevenueCat con su id
 *   (`Purchases.logIn(orgId)`). RevenueCat valida la compra con Google en su
 *   servidor y avisa a /api/billing/revenuecat, que escribe el plan en
 *   `organizations` igual que el webhook de Stripe. La app nunca escribe el
 *   plan: solo espera a que el servidor lo haya cambiado.
 * - La clave pública del SDK sale de EXPO_PUBLIC_REVENUECAT_ANDROID_KEY o, si
 *   no está en la build, de /api/app/store-config (variable de Vercel
 *   REVENUECAT_ANDROID_SDK_KEY). Sin clave no se ofrece nada y la app se
 *   comporta como antes.
 * - Solo Android por ahora; iOS sigue sin compras (decisión del 25 nov 2026).
 */

export const STORE_PURCHASES_PLATFORM = Platform.OS === "android";

const ANDROID_PACKAGE = "com.archivum.app";

let configuredFor: string | null = null;
let configurePromise: Promise<boolean> | null = null;
let cachedKey: string | null | undefined;

async function sdkKey(): Promise<string | null> {
  if (cachedKey !== undefined) return cachedKey;
  const fromBuild = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY?.trim();
  if (fromBuild) return (cachedKey = fromBuild);
  try {
    const res = await fetch(`${APP_URL}/api/app/store-config`);
    const json = await res.json();
    const key = json?.revenuecat?.android;
    // Solo se guarda una respuesta válida: un fallo de red se reintenta.
    cachedKey = typeof key === "string" && key.startsWith("goog_") ? key : null;
    return cachedKey;
  } catch {
    return null;
  }
}

/**
 * Prepara RevenueCat para la organización. Devuelve false si en esta
 * plataforma o build no hay compras (sin clave, sin el módulo nativo).
 */
export async function ensurePurchases(orgId: string): Promise<boolean> {
  if (!STORE_PURCHASES_PLATFORM || !orgId) return false;
  if (configuredFor === orgId) return true;
  if (configurePromise) {
    const ok = await configurePromise;
    if (!ok) return false;
    if (configuredFor === orgId) return true;
  }
  configurePromise = (async () => {
    try {
      const key = await sdkKey();
      if (!key) return false;
      if (!(await Purchases.isConfigured())) {
        Purchases.configure({ apiKey: key, appUserID: orgId });
      } else {
        await Purchases.logIn(orgId);
      }
      configuredFor = orgId;
      return true;
    } catch (e) {
      console.warn("[purchases] no disponible:", e);
      return false;
    } finally {
      configurePromise = null;
    }
  })();
  return configurePromise;
}

export type StoreCatalog = {
  /** Suscripciones por producto de tienda (sin el plan base). */
  plans: Record<string, PurchasesStoreProduct>;
  docsPack: PurchasesStoreProduct | null;
};

const baseId = (identifier: string) => identifier.split(":")[0];

/** Productos con el precio que da Google Play (IVA incluido, en la moneda del usuario). */
export async function loadCatalog(): Promise<StoreCatalog> {
  const [subs, oneTime] = await Promise.all([
    Purchases.getProducts(Object.keys(STORE_PLAN_PRODUCTS), Purchases.PRODUCT_CATEGORY.SUBSCRIPTION),
    Purchases.getProducts([STORE_DOCS_PACK_PRODUCT], Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION),
  ]);
  const plans: Record<string, PurchasesStoreProduct> = {};
  for (const p of subs) {
    const id = baseId(p.identifier);
    // Un producto puede llegar repetido por plan base; nos quedamos con el mensual.
    if (!plans[id] || p.identifier.endsWith(":mensual")) plans[id] = p;
  }
  return { plans, docsPack: oneTime.find(p => baseId(p.identifier) === STORE_DOCS_PACK_PRODUCT) ?? null };
}

export type PurchaseOutcome = "done" | "cancelled";

/**
 * Compra una suscripción. Si la organización ya tiene otra de Google Play, se
 * hace como cambio de plan (Google prorratea el tiempo que queda) para que no
 * acabe pagando dos.
 */
export async function buySubscription(
  product: PurchasesStoreProduct,
  currentPlayProductId: string | null,
): Promise<PurchaseOutcome> {
  const old = currentPlayProductId ? baseId(currentPlayProductId) : null;
  const change = old && old !== baseId(product.identifier)
    ? { oldProductIdentifier: old, prorationMode: Purchases.PRORATION_MODE.IMMEDIATE_WITH_TIME_PRORATION }
    : null;
  return run(() => Purchases.purchaseStoreProduct(product, change));
}

export async function buyDocsPack(product: PurchasesStoreProduct): Promise<PurchaseOutcome> {
  return run(() => Purchases.purchaseStoreProduct(product));
}

async function run(fn: () => Promise<unknown>): Promise<PurchaseOutcome> {
  try {
    await fn();
    return "done";
  } catch (e: any) {
    if (e?.userCancelled || e?.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return "cancelled";
    throw e;
  }
}

/** Vuelve a mandar a RevenueCat las compras de esta cuenta de Google. */
export async function restore(): Promise<void> {
  await Purchases.restorePurchases();
}

/** Pantalla de suscripciones de Google Play (cancelar, cambiar el método de pago). */
export async function openPlaySubscriptions(productId?: string | null): Promise<void> {
  const sku = productId ? `&sku=${encodeURIComponent(baseId(productId))}` : "";
  await Linking.openURL(`https://play.google.com/store/account/subscriptions?package=${ANDROID_PACKAGE}${sku}`);
}

/** Mensaje legible de un error de compra. */
export function purchaseErrorMessage(e: any): string {
  return typeof e?.message === "string" && e.message ? e.message : String(e ?? "");
}
