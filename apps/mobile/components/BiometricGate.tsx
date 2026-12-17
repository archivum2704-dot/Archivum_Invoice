import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Modal, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Fingerprint, ScanFace } from "lucide-react-native";
import { useAuth } from "@/context/auth-context";
import { useColors } from "@/lib/colors";
import { fonts } from "@/lib/typography";
import { spacing } from "@/lib/spacing";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui";
import {
  authenticate, getBiometricLockUser, getBiometricSupport, isBiometricLockEnabled,
  RELOCK_AFTER_MS, type BiometricKind,
} from "@/lib/biometric";

type Phase = "checking" | "locked" | "open";

/**
 * Asks for Face ID / fingerprint before showing anything when the person
 * turned it on in Ajustes:
 *  - on a cold start with a stored session (a fresh password sign-in is not
 *    asked again), the app behind is not even mounted;
 *  - on coming back after RELOCK_AFTER_MS in the background, a modal covers
 *    the app without unmounting it, so a half-filled form is not lost.
 * "Entrar con tu contraseña" signs out and leads to the normal login.
 */
export function BiometricGate({ children }: { children: ReactNode }) {
  const { session, loading, signOut } = useAuth();
  const userId = session?.user?.id ?? null;
  const [phase, setPhase] = useState<Phase>("checking");
  const [coldStart, setColdStart] = useState(true);
  const decidedRef = useRef(false);
  const backgroundAtRef = useRef<number | null>(null);
  const promptingRef = useRef(false);

  // Cold start: decide once, as soon as auth has restored (or not) the session.
  useEffect(() => {
    if (loading || decidedRef.current) return;
    decidedRef.current = true;
    if (!userId) { setPhase("open"); setColdStart(false); return; }
    void (async () => {
      // Locked even if the phone no longer offers biometrics: the system
      // prompt then falls back to the device passcode, and the password
      // button is always there.
      if ((await getBiometricLockUser()) === userId) setPhase("locked");
      else { setPhase("open"); setColdStart(false); }
    })();
  }, [loading, userId]);

  // Signed out (or session gone) while locked: nothing left to protect.
  useEffect(() => {
    if (!loading && decidedRef.current && !userId && phase !== "open") {
      setPhase("open");
      setColdStart(false);
    }
  }, [loading, userId, phase]);

  // Returning from the background.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (promptingRef.current) return; // the system prompt itself toggles the state on iOS
      if (state === "background") {
        backgroundAtRef.current = Date.now();
        return;
      }
      if (state !== "active") return;
      const since = backgroundAtRef.current;
      backgroundAtRef.current = null;
      if (!userId || since == null || Date.now() - since < RELOCK_AFTER_MS) return;
      void isBiometricLockEnabled(userId).then((on) => {
        if (on) setPhase((p) => (p === "open" ? "locked" : p));
      });
    });
    return () => sub.remove();
  }, [userId]);

  const onUnlocked = useCallback(() => {
    setPhase("open");
    setColdStart(false);
  }, []);

  const lockScreen = (
    <LockScreen
      promptingRef={promptingRef}
      onUnlocked={onUnlocked}
      onUsePassword={() => { void signOut(); }}
    />
  );

  // Cold start: nothing of the app is rendered until it is unlocked.
  if (coldStart && userId && phase !== "open") {
    return phase === "checking" ? <Blank /> : lockScreen;
  }

  return (
    <>
      {children}
      <Modal visible={!!userId && phase === "locked"} animationType="none" statusBarTranslucent onRequestClose={() => {}}>
        {lockScreen}
      </Modal>
    </>
  );
}

function Blank() {
  const C = useColors();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.bg }}>
      <ActivityIndicator size="large" color={C.blue} />
    </View>
  );
}

function LockScreen({ promptingRef, onUnlocked, onUsePassword }: {
  promptingRef: { current: boolean };
  onUnlocked: () => void;
  onUsePassword: () => void;
}) {
  const { t } = useTranslation();
  const C = useColors();
  const [kind, setKind] = useState<BiometricKind>("generic");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const autoTried = useRef(false);

  const method = t(`biometric.method.${kind}`);

  const tryUnlock = useCallback(async () => {
    if (promptingRef.current) return;
    promptingRef.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const res = await authenticate(t("biometric.prompt"), t("common.cancel"));
      if (res === "ok") { onUnlocked(); return; }
      if (res === "failed") setMessage(t("biometric.lock.failed"));
      if (res === "unavailable") setMessage(t("biometric.lock.unavailable"));
    } finally {
      promptingRef.current = false;
      setBusy(false);
    }
  }, [onUnlocked, promptingRef, t]);

  // Ask straight away once; after a cancel the button is there to retry.
  useEffect(() => {
    let alive = true;
    void getBiometricSupport().then((s) => {
      if (!alive) return;
      setKind(s.kind);
      if (!autoTried.current) { autoTried.current = true; void tryUnlock(); }
    });
    return () => { alive = false; };
  }, [tryUnlock]);

  const Icon = kind === "faceId" || kind === "face" ? ScanFace : Fingerprint;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.lg }}>
      <Logo size={64} />
      <Text style={{ fontFamily: fonts.bold, fontSize: 20, color: C.text, textAlign: "center" }}>{t("biometric.lock.title")}</Text>
      <Text style={{ fontFamily: fonts.regular, fontSize: 14, color: C.muted, textAlign: "center", lineHeight: 20 }}>
        {t("biometric.lock.body", { method })}
      </Text>
      {message && (
        <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: C.red, textAlign: "center" }}>{message}</Text>
      )}
      <Button
        label={t("biometric.lock.unlock", { method })}
        onPress={() => { void tryUnlock(); }}
        loading={busy}
        icon={<Icon size={18} color="#fff" strokeWidth={1.9} />}
      />
      <TouchableOpacity onPress={onUsePassword} disabled={busy} style={{ padding: spacing.sm }}>
        <Text style={{ fontFamily: fonts.medium, fontSize: 14, color: C.blue }}>{t("biometric.lock.usePassword")}</Text>
      </TouchableOpacity>
    </View>
  );
}
