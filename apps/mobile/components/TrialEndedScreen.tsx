import { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react-native";
import { useColors } from "@/lib/colors";
import { useAuth } from "@/context/auth-context";
import { HIDE_PURCHASE_HINTS } from "@/lib/store-rules";
import { DeleteAccountModal } from "@/components/DeleteAccountModal";
import { StorePlans, type StorePlansAvailability } from "@/components/StorePlans";

/**
 * Pantalla que sustituye a la app cuando la prueba de 30 días ha terminado y
 * la organización no ha contratado un plan (paymentRequired en lib/pricing).
 *
 * En Android, si la build tiene compras de Google Play (StorePlans), el
 * administrador contrata aquí mismo. Si no, la app no enlaza al pago de la
 * web (Apple 3.1.1 y Google Play lo restringen): en Android se dice dónde se
 * contrata, como BillingNotice; en iOS solo se explica que la cuenta no tiene
 * un plan activo. «Ya lo he contratado» vuelve
 * a leer la organización, para entrar sin cerrar la app tras pagar en la web.
 */
export function TrialEndedScreen() {
  const C = useColors();
  const { t } = useTranslation();
  const { refreshProfile, signOut, isAdmin } = useAuth();
  const [checking, setChecking] = useState(false);
  // Borrar la cuenta tiene que poder hacerse desde la app aunque esté
  // bloqueada (App Store 5.1.1(v)); Ajustes no se puede abrir desde aquí.
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [store, setStore] = useState<StorePlansAvailability>("loading");

  const body = HIDE_PURCHASE_HINTS
    ? t("trialEnded.bodyIos")
    : !isAdmin ? t("trialEnded.bodyMember")
    : store === "available" ? t("trialEnded.bodyStore")
    : t("trialEnded.bodyAdmin");

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}
    >
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.segmentBg, alignItems: "center", justifyContent: "center" }}>
        <Lock size={26} color={C.blue} />
      </View>
      <Text style={{ fontSize: 19, fontWeight: "700", color: C.text, textAlign: "center" }}>{t("trialEnded.title")}</Text>
      <Text style={{ fontSize: 14, color: C.muted, textAlign: "center", lineHeight: 21 }}>{body}</Text>
      <Text style={{ fontSize: 13, color: C.muted, textAlign: "center", lineHeight: 19 }}>{t("trialEnded.nothingDeleted")}</Text>
      {isAdmin && (
        <View style={{ alignSelf: "stretch" }}>
          <StorePlans plansOnly onAvailability={setStore} />
        </View>
      )}
      <TouchableOpacity
        disabled={checking}
        onPress={async () => { setChecking(true); await refreshProfile(); setChecking(false); }}
        style={{ backgroundColor: C.blue, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 28, opacity: checking ? 0.6 : 1, marginTop: 8 }}
      >
        {checking
          ? <ActivityIndicator color="#fff" />
          : <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{t("trialEnded.check")}</Text>}
      </TouchableOpacity>
      <TouchableOpacity onPress={() => { void signOut(); }}>
        <Text style={{ color: C.muted, fontSize: 14 }}>{t("trialEnded.signOut")}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setDeleteOpen(true)}>
        <Text style={{ color: C.muted, fontSize: 13, textDecorationLine: "underline" }}>{t("trialEnded.deleteAccount")}</Text>
      </TouchableOpacity>
      <DeleteAccountModal visible={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </ScrollView>
  );
}
