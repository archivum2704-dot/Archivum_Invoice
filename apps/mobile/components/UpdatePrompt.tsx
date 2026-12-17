import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Modal, Platform, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useTranslation } from "react-i18next";
import { useColors } from "@/lib/colors";
import { APP_URL } from "@/lib/config";

/**
 * Avisos de actualización.
 *
 * 1. Versión nueva en la tienda (Google Play / App Store): lee
 *    /api/app/version de la web (apps/web/lib/app-release.ts). Si la versión
 *    instalada es menor que `latest`, muestra «Hay una nueva versión» con un
 *    botón a la ficha de la tienda. Si es menor que `minimum`, no se puede
 *    cerrar. «Ahora no» lo oculta un día.
 * 2. Actualización OTA (expo-updates) ya descargada: «Hay una actualización
 *    lista» con «Reiniciar», que la aplica al momento en vez de esperar al
 *    siguiente arranque en frío.
 *
 * Comprueba al abrir la app y al volver a ella, como mucho cada 30 minutos.
 */
const SNOOZE_KEY = "archivum_update_snooze_until";
const CHECK_EVERY_MS = 30 * 60 * 1000;

function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(n => parseInt(n, 10) || 0);
  const pb = b.split(".").map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

type StoreUpdate = { storeUrl: string; forced: boolean; latest: string };

export function UpdatePrompt() {
  const C = useColors();
  const { t } = useTranslation();
  const [store, setStore] = useState<StoreUpdate | null>(null);
  const [otaReady, setOtaReady] = useState(false);
  const lastCheck = useRef(0);

  const check = useCallback(async () => {
    if (__DEV__) return;
    if (Date.now() - lastCheck.current < CHECK_EVERY_MS) return;
    lastCheck.current = Date.now();

    // 1. Tienda
    try {
      const installed = Constants.expoConfig?.version;
      const res = await fetch(`${APP_URL}/api/app/version`);
      if (installed && res.ok) {
        const data = await res.json();
        const rel = Platform.OS === "ios" ? data?.ios : data?.android;
        if (rel?.storeUrl && rel?.latest && compareVersions(installed, rel.latest) < 0) {
          const forced = !!rel.minimum && compareVersions(installed, rel.minimum) < 0;
          const snoozed = Number(await AsyncStorage.getItem(SNOOZE_KEY)) || 0;
          if (forced || snoozed < Date.now()) {
            setStore({ storeUrl: rel.storeUrl, forced, latest: rel.latest });
            return;
          }
        }
      }
    } catch { /* sin red: se vuelve a mirar más tarde */ }

    // 2. OTA
    try {
      if (!Updates.isEnabled) return;
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable) return;
      const fetched = await Updates.fetchUpdateAsync();
      if (fetched.isNew) setOtaReady(true);
    } catch { /* se aplicará en el siguiente arranque */ }
  }, []);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener("change", s => { if (s === "active") void check(); });
    return () => sub.remove();
  }, [check]);

  const snooze = async () => {
    await AsyncStorage.setItem(SNOOZE_KEY, String(Date.now() + 24 * 3600 * 1000)).catch(() => {});
    setStore(null);
  };

  if (store) {
    return (
      <Modal transparent animationType="fade" visible onRequestClose={store.forced ? () => {} : snooze}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", padding: 28 }}>
          <View style={{ width: "100%", maxWidth: 380, backgroundColor: C.surface, borderRadius: 18, padding: 22, gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: C.text }}>{t("update.storeTitle")}</Text>
            <Text style={{ fontSize: 14, color: C.muted, lineHeight: 20 }}>
              {store.forced ? t("update.storeBodyForced", { version: store.latest }) : t("update.storeBody", { version: store.latest })}
            </Text>
            <TouchableOpacity
              onPress={() => { void Linking.openURL(store.storeUrl); }}
              style={{ backgroundColor: C.blue, borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 4 }}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>
                {Platform.OS === "ios" ? t("update.openAppStore") : t("update.openPlayStore")}
              </Text>
            </TouchableOpacity>
            {!store.forced && (
              <TouchableOpacity onPress={() => { void snooze(); }} style={{ alignItems: "center", paddingVertical: 6 }}>
                <Text style={{ color: C.muted, fontSize: 14 }}>{t("update.notNow")}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    );
  }

  if (otaReady) {
    return (
      <View style={{ position: "absolute", left: 16, right: 16, bottom: 90, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, elevation: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
        <Text style={{ flex: 1, color: C.text, fontSize: 14 }}>{t("update.otaReady")}</Text>
        <TouchableOpacity onPress={() => { void Updates.reloadAsync(); }}>
          <Text style={{ color: C.blue, fontWeight: "700", fontSize: 14 }}>{t("update.restart")}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setOtaReady(false)}>
          <Text style={{ color: C.muted, fontSize: 14 }}>{t("update.later")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return null;
}
