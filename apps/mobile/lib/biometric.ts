import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type * as LocalAuthenticationModule from "expo-local-authentication";

/**
 * Biometric unlock (Face ID, Touch ID, fingerprint, face unlock).
 *
 * The native module ships from version 1.0.2. It is loaded lazily and inside
 * a try: `expo-local-authentication` throws on import when the binary lacks
 * the module, and an OTA bundle must never take the whole app down with it.
 * Without the module every helper here answers "not available" and the
 * setting is simply not offered.
 */
type LocalAuth = typeof LocalAuthenticationModule;

let cached: LocalAuth | null | undefined;
function localAuth(): LocalAuth | null {
  if (cached !== undefined) return cached;
  if (Platform.OS === "web") return (cached = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require("expo-local-authentication") as LocalAuth;
  } catch {
    cached = null;
  }
  return cached;
}

/** What the device calls its biometric method, to label the setting and the prompt. */
export type BiometricKind = "faceId" | "touchId" | "face" | "fingerprint" | "generic";

export interface BiometricSupport {
  /** Hardware present and at least one face or finger enrolled. */
  available: boolean;
  /** The phone has a fingerprint or face sensor, enrolled or not. With
   * hasHardware and not available, the person only has to register a
   * fingerprint or face in the phone's own settings. */
  hasHardware: boolean;
  kind: BiometricKind;
}

const NONE: BiometricSupport = { available: false, hasHardware: false, kind: "generic" };

export async function getBiometricSupport(): Promise<BiometricSupport> {
  const la = localAuth();
  if (!la) return NONE;
  try {
    const [hasHardware, enrolled, types] = await Promise.all([
      la.hasHardwareAsync(),
      la.isEnrolledAsync(),
      la.supportedAuthenticationTypesAsync(),
    ]);
    const face = types.includes(la.AuthenticationType.FACIAL_RECOGNITION);
    const finger = types.includes(la.AuthenticationType.FINGERPRINT);
    let kind: BiometricKind = "generic";
    if (Platform.OS === "ios") kind = face ? "faceId" : finger ? "touchId" : "generic";
    // Android phones often offer both; the system prompt picks, so stay generic.
    else if (face && !finger) kind = "face";
    else if (finger && !face) kind = "fingerprint";
    return { available: hasHardware && enrolled, hasHardware, kind };
  } catch {
    return NONE;
  }
}

export type UnlockResult = "ok" | "cancelled" | "failed" | "unavailable";

/**
 * Shows the system prompt. The device PIN/passcode is allowed as a fallback
 * (it is the same owner), so a wet finger or a mask never locks anyone out.
 */
export async function authenticate(promptMessage: string, cancelLabel: string): Promise<UnlockResult> {
  const la = localAuth();
  if (!la) return "unavailable";
  try {
    const res = await la.authenticateAsync({ promptMessage, cancelLabel, disableDeviceFallback: false });
    if (res.success) return "ok";
    if (res.error === "user_cancel" || res.error === "system_cancel" || res.error === "app_cancel") return "cancelled";
    if (res.error === "not_available" || res.error === "not_enrolled" || res.error === "passcode_not_set") return "unavailable";
    return "failed";
  } catch {
    return "failed";
  }
}

/* ── Preference ──────────────────────────────────────────────────────────────
 * Stored on the device only, as the id of the account that turned it on: a
 * different account signing in on the same phone is not locked by someone
 * else's choice, and nothing needs clearing on sign-out. */
const PREF_KEY = "archivum_biometric_lock";

export async function getBiometricLockUser(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(PREF_KEY);
  } catch {
    return null;
  }
}

export async function isBiometricLockEnabled(userId: string): Promise<boolean> {
  return (await getBiometricLockUser()) === userId;
}

export async function setBiometricLock(userId: string, enabled: boolean): Promise<void> {
  if (enabled) await SecureStore.setItemAsync(PREF_KEY, userId);
  else if ((await getBiometricLockUser()) === userId) await SecureStore.deleteItemAsync(PREF_KEY);
}

/** Time in the background after which the app asks again on return. Short
 * trips (taking a photo of a receipt, sharing a PDF) do not trigger it. */
export const RELOCK_AFTER_MS = 5 * 60 * 1000;
