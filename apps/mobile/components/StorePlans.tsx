import { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react-native";
import type { PurchasesStoreProduct } from "react-native-purchases";
import { useAuth } from "@/context/auth-context";
import { supabase } from "@/lib/supabase";
import { useColors } from "@/lib/colors";
import { fonts } from "@/lib/typography";
import { spacing } from "@/lib/spacing";
import { ADDONS, PLANS } from "@/lib/pricing";
import { Button, Card } from "@/components/ui";
import { STORE_PLAN_ORDER, planForStoreProduct, storeProductForPlan } from "@/lib/store-billing";
import {
  STORE_PURCHASES_PLATFORM, buyDocsPack, buySubscription, ensurePurchases, loadCatalog,
  openPlaySubscriptions, purchaseErrorMessage, restore, type StoreCatalog,
} from "@/lib/purchases";

/** Lo que el servidor sabe del cobro de la organización. */
type BillingRow = {
  subscription_plan: string | null;
  subscription_status: string | null;
  stripe_subscription_id: string | null;
  billing_store: string | null;
  store_product_id: string | null;
  extra_docs_quantity: number | null;
};

async function readBilling(orgId: string): Promise<BillingRow | null> {
  const full = await supabase.from("organizations")
    .select("subscription_plan, subscription_status, stripe_subscription_id, billing_store, store_product_id, extra_docs_quantity")
    .eq("id", orgId).maybeSingle();
  if (!full.error) return full.data as BillingRow | null;
  // Sin la migración 20261126_store_billing.sql las columnas de tienda no
  // existen: se sigue sin ellas en vez de romper la pantalla.
  const basic = await supabase.from("organizations")
    .select("subscription_plan, subscription_status, stripe_subscription_id, extra_docs_quantity")
    .eq("id", orgId).maybeSingle();
  return basic.data ? { ...(basic.data as any), billing_store: null, store_product_id: null } : null;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export type StorePlansAvailability = "loading" | "available" | "unavailable";

/**
 * Planes y bono de documentos con Google Play Billing (lib/purchases.ts).
 *
 * El plan no lo escribe la app: tras pagar, se espera a que el servidor lo
 * reciba de RevenueCat (/api/billing/revenuecat) y se vuelve a leer la
 * organización. `plansOnly` deja solo los planes (pantalla de fin de prueba).
 * `onAvailability` avisa al padre de si hay compras, para que muestre el
 * texto de siempre cuando no las hay (build sin clave, otra plataforma).
 */
export function StorePlans({ plansOnly = false, onAvailability }: {
  plansOnly?: boolean;
  onAvailability?: (a: StorePlansAvailability) => void;
}) {
  const C = useColors();
  const { t } = useTranslation();
  const { orgId, isAdmin, isPaid, refreshOrg } = useAuth();
  const [state, setState] = useState<StorePlansAvailability>(STORE_PURCHASES_PLATFORM ? "loading" : "unavailable");
  const [catalog, setCatalog] = useState<StoreCatalog | null>(null);
  const [billing, setBilling] = useState<BillingRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Tras pagar: el servidor tarda unos segundos en recibir la compra.
  const [activating, setActivating] = useState(false);

  useEffect(() => { onAvailability?.(state); }, [state, onAvailability]);

  useEffect(() => {
    if (!STORE_PURCHASES_PLATFORM || !orgId) return;
    let alive = true;
    (async () => {
      const [ok, row] = await Promise.all([ensurePurchases(orgId), readBilling(orgId)]);
      if (!alive) return;
      setBilling(row);
      if (!ok) { setState("unavailable"); return; }
      try {
        const cat = await loadCatalog();
        if (!alive) return;
        setCatalog(cat);
        setState(Object.keys(cat.plans).length > 0 ? "available" : "unavailable");
      } catch (e) {
        console.warn("[purchases] catálogo:", e);
        if (alive) setState("unavailable");
      }
    })();
    return () => { alive = false; };
  }, [orgId]);

  /**
   * Espera a que el servidor refleje la compra (lo normal: segundos; con
   * Google a veces un minuto) y aplica el plan en la app sin cerrar sesión ni
   * reiniciar (refreshOrg). Si tarda más, sigue mirando unos minutos en
   * segundo plano y lo aplica en cuanto llega.
   */
  const waitFor = useCallback(async (
    done: (row: BillingRow) => boolean,
    { tries = 45, afterPurchase = true }: { tries?: number; afterPurchase?: boolean } = {},
  ): Promise<boolean> => {
    if (!orgId) return false;
    const poll = async (tries: number, everyMs: number) => {
      for (let i = 0; i < tries; i++) {
        await sleep(everyMs);
        const row = await readBilling(orgId);
        if (row) setBilling(row);
        if (row && done(row)) { await refreshOrg(); return true; }
      }
      return false;
    };
    if (afterPurchase) setActivating(true);
    try {
      if (await poll(tries, 2000)) return true;
    } finally {
      setActivating(false);
    }
    if (afterPurchase) void poll(30, 10000);
    return false;
  }, [orgId, refreshOrg]);

  if (state === "unavailable") return null;
  if (state === "loading") {
    return <View style={{ padding: spacing.lg, alignItems: "center" }}><ActivityIndicator color={C.blue} /></View>;
  }

  const onPlay = billing?.billing_store === "play_store";
  const currentPlayPlan = onPlay ? planForStoreProduct(billing?.store_product_id) : null;
  // Paga con Stripe (web): no se ofrece una segunda suscripción en la tienda.
  const paysOutside = !onPlay && !!billing?.stripe_subscription_id &&
    ["active", "trialing", "past_due"].includes(billing?.subscription_status ?? "");

  const subscribe = async (plan: string, product: PurchasesStoreProduct) => {
    setBusy(product.identifier);
    try {
      const outcome = await buySubscription(product, onPlay ? billing?.store_product_id ?? null : null);
      if (outcome === "cancelled") return;
      // billing_store puede faltar si la migración de tiendas no está; entonces
      // basta con el plan activo y sin suscripción de Stripe.
      const active = await waitFor(row => row.subscription_plan === plan && (
        row.billing_store === "play_store" ||
        (row.subscription_status === "active" && !row.stripe_subscription_id)
      ));
      Alert.alert(
        active ? t("storePlans.doneTitle") : t("storePlans.pendingTitle"),
        active ? t("storePlans.doneBody", { plan: PLANS[plan as keyof typeof PLANS].name }) : t("storePlans.pendingBody"),
      );
    } catch (e) {
      Alert.alert(t("common.error"), t("storePlans.error", { detail: purchaseErrorMessage(e) }));
    } finally {
      setBusy(null);
    }
  };

  const buyPack = async (product: PurchasesStoreProduct) => {
    setBusy(product.identifier);
    const before = billing?.extra_docs_quantity ?? 0;
    try {
      const outcome = await buyDocsPack(product);
      if (outcome === "cancelled") return;
      const added = await waitFor(row => (row.extra_docs_quantity ?? 0) > before);
      Alert.alert(
        added ? t("storePlans.packDoneTitle") : t("storePlans.pendingTitle"),
        added ? t("storePlans.packDoneBody") : t("storePlans.pendingBody"),
      );
    } catch (e) {
      Alert.alert(t("common.error"), t("storePlans.error", { detail: purchaseErrorMessage(e) }));
    } finally {
      setBusy(null);
    }
  };

  const onRestore = async () => {
    setBusy("restore");
    try {
      await restore();
      await waitFor(row => row.billing_store === "play_store", { tries: 5, afterPurchase: false });
      Alert.alert(t("storePlans.restoredTitle"), t("storePlans.restoredBody"));
    } catch (e) {
      Alert.alert(t("common.error"), t("storePlans.error", { detail: purchaseErrorMessage(e) }));
    } finally {
      setBusy(null);
    }
  };

  const note = (text: string) => (
    <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: C.muted, lineHeight: 19, textAlign: "center" }}>{text}</Text>
  );

  if (!isAdmin) return <View style={{ padding: spacing.md }}>{note(t("storePlans.adminsOnly"))}</View>;

  return (
    <View style={{ gap: spacing.md }}>
      {activating && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: C.segmentBg, borderRadius: 12, padding: spacing.md }}>
          <ActivityIndicator color={C.blue} />
          <Text style={{ flex: 1, fontFamily: fonts.regular, fontSize: 13, color: C.text, lineHeight: 19 }}>{t("storePlans.activating")}</Text>
        </View>
      )}
      {paysOutside ? note(t("storePlans.paysOutside")) : STORE_PLAN_ORDER.map(plan => {
        const productId = storeProductForPlan(plan);
        const product = productId ? catalog?.plans[productId] : undefined;
        if (!product) return null;
        const p = PLANS[plan];
        const isCurrent = currentPlayPlan === plan;
        return (
          <Card key={plan}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: C.text }}>{p.name}</Text>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 15, color: C.text }}>
                {t("storePlans.perMonth", { price: product.priceString })}
              </Text>
            </View>
            <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: C.muted, marginTop: spacing.xs, lineHeight: 19 }}>
              {t("storePlans.features", { docs: p.docs.toLocaleString(), records: p.records.toLocaleString(), count: p.users })}
              {p.orders ? "" : t("storePlans.noOrders")}
            </Text>
            <View style={{ marginTop: spacing.md }}>
              {isCurrent ? (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, paddingVertical: spacing.sm }}>
                  <Check size={16} color={C.green} strokeWidth={2} />
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: C.green }}>{t("storePlans.current")}</Text>
                </View>
              ) : (
                <Button
                  label={currentPlayPlan ? t("storePlans.switch") : t("storePlans.subscribe")}
                  size="md"
                  loading={busy === product.identifier}
                  disabled={!!busy}
                  onPress={() => subscribe(plan, product)}
                />
              )}
            </View>
          </Card>
        );
      })}

      {!plansOnly && (billing?.extra_docs_quantity ?? 0) > 0 && (
        <View style={{ backgroundColor: C.segmentBg, borderRadius: 12, padding: spacing.md }}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: C.text }}>
            {t("storePlans.ownedPacks", {
              count: billing?.extra_docs_quantity ?? 0,
              docs: ((billing?.extra_docs_quantity ?? 0) * ADDONS.extraDocs.docs).toLocaleString(),
            })}
          </Text>
          <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: C.muted, marginTop: 2, lineHeight: 17 }}>
            {t("storePlans.ownedPacksHint")}
          </Text>
        </View>
      )}

      {!plansOnly && isPaid && catalog?.docsPack && (
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 15, color: C.text }}>{t("storePlans.packTitle")}</Text>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 15, color: C.text }}>{catalog.docsPack.priceString}</Text>
          </View>
          <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: C.muted, marginTop: spacing.xs, lineHeight: 19 }}>
            {t("storePlans.packBody")}
          </Text>
          <View style={{ marginTop: spacing.md }}>
            <Button
              label={t("storePlans.buyPack")}
              size="md"
              variant="secondary"
              loading={busy === catalog.docsPack.identifier}
              disabled={!!busy}
              onPress={() => buyPack(catalog.docsPack!)}
            />
          </View>
        </Card>
      )}

      {!paysOutside && note(t("storePlans.legal"))}

      <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing.lg, flexWrap: "wrap" }}>
        <TouchableOpacity disabled={!!busy} onPress={onRestore} style={{ padding: spacing.sm }}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: C.blue }}>
            {busy === "restore" ? t("storePlans.restoring") : t("storePlans.restore")}
          </Text>
        </TouchableOpacity>
        {onPlay && (
          <TouchableOpacity onPress={() => { void openPlaySubscriptions(billing?.store_product_id); }} style={{ padding: spacing.sm }}>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: C.blue }}>{t("storePlans.manage")}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

/** Para Ajustes: lee si la organización paga con Google Play. */
export function useStoreBilling(orgId: string | null) {
  const [row, setRow] = useState<BillingRow | null>(null);
  useEffect(() => {
    if (!orgId) return;
    let alive = true;
    readBilling(orgId).then(r => { if (alive) setRow(r); });
    return () => { alive = false; };
  }, [orgId]);
  return row;
}

/** Para Ajustes: si esta build y plataforma pueden comprar en Google Play. */
export function useStorePurchasesAvailable(orgId: string | null) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (!STORE_PURCHASES_PLATFORM || !orgId) return;
    let alive = true;
    ensurePurchases(orgId).then(ok => { if (alive) setAvailable(ok); });
    return () => { alive = false; };
  }, [orgId]);
  return available;
}
