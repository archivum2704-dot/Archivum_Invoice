import { useEffect, useState } from "react";
import { View, Text } from "react-native";
import { supabase } from "@/lib/supabase";
import { useColors } from "@/lib/colors";
import { fonts } from "@/lib/typography";
import { spacing } from "@/lib/spacing";
import { radius } from "@/lib/radius";
import { LEGAL_VERSION } from "@/lib/legal-version";
import { KeyboardModal } from "@/components/KeyboardModal";
import { Button } from "@/components/ui";
import { LegalConsentCheckbox } from "@/components/LegalConsent";

/**
 * Same as the web's LegalAcceptanceGate: accounts that never accepted the
 * conditions in force (created before 3 Nov 2026, or LEGAL_VERSION changed)
 * accept them once. The record is the user's metadata, as on sign-up.
 */
const ACCEPT_TIMEOUT_MS = 20_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export function LegalAcceptanceGate() {
  const C = useColors();
  const [needed, setNeeded] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user && data.user.user_metadata?.legal_version !== LEGAL_VERSION) setNeeded(true);
    });
  }, []);

  // The button must never spin forever. The 1.0.1 build (versionCode 3) ships
  // a bundle older than the 19 Nov auth-listener fix: there updateUser waits
  // for a listener that waits for Supabase's own lock, and the promise never
  // settles. A timeout and try/finally turn any hang or throw into a message.
  const accept = async () => {
    setSaving(true); setError(null);
    try {
      const { error: err } = await withTimeout(
        supabase.auth.updateUser({
          data: { legal_version: LEGAL_VERSION, legal_accepted_at: new Date().toISOString() },
        }),
        ACCEPT_TIMEOUT_MS,
      );
      if (err) { setError("No se pudo guardar la aceptación. Inténtalo de nuevo."); return; }
      setNeeded(false);
    } catch {
      setError("No se pudo guardar la aceptación. Comprueba tu conexión, cierra la app del todo y vuelve a abrirla.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={needed} animationType="fade" transparent onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: C.overlay, justifyContent: "center", padding: spacing.lg }}>
        <View style={{ backgroundColor: C.surface, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.md }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 17, color: C.text }}>Condiciones de Archivum</Text>
          <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: C.muted, lineHeight: 19 }}>
            Hemos actualizado los Términos y condiciones de uso y la Política de privacidad. Para seguir usando
            Archivum tienes que aceptar los términos y el Contrato de encargo del tratamiento de datos.
          </Text>
          <LegalConsentCheckbox checked={checked} onChange={setChecked} />
          {!!error && <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: C.red }}>{error}</Text>}
          <Button label="Aceptar y continuar" onPress={accept} disabled={!checked || saving} loading={saving} />
        </View>
      </View>
    </KeyboardModal>
  );
}
