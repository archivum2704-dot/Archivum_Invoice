import { useCallback, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "@/lib/colors";
import { fonts } from "@/lib/typography";
import { spacing } from "@/lib/spacing";
import { BillingNotice } from "@/components/BillingNotice";
import { StorePlans, type StorePlansAvailability } from "@/components/StorePlans";

/**
 * Planes y bonos con Google Play (Ajustes → Plan y facturación → Planes y
 * bonos). Sin compras en esta build o plataforma, muestra el aviso de siempre.
 */
export default function PlanesScreen() {
  const C = useColors();
  const { t } = useTranslation();
  const [availability, setAvailability] = useState<StorePlansAvailability>("loading");
  // La pantalla queda montada entre visitas: al volver se lee otra vez lo
  // comprado (bonos, plan) en lugar de enseñar lo de la primera visita.
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => { setVisit(v => v + 1); }, []));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={["top"]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
        <TouchableOpacity onPress={() => router.back()}><ArrowLeft size={22} color={C.text} strokeWidth={1.75} /></TouchableOpacity>
        <Text style={{ fontFamily: fonts.extrabold, fontSize: 22, color: C.text }}>{t("storePlans.title")}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md }}>
        <StorePlans key={visit} onAvailability={setAvailability} />
        {availability === "unavailable" && <BillingNotice />}
      </ScrollView>
    </SafeAreaView>
  );
}
