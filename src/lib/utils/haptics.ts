import { Platform } from "react-native";

export type HapticStyle = "light" | "medium" | "success";

/**
 * Lightweight cross-platform haptic feedback helper.
 * Triggers crisp tactile buzz on supporting mobile devices with zero crashes on desktop/web.
 */
export function triggerHaptic(style: HapticStyle = "light"): void {
  if (Platform.OS === "web" && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      const pattern = style === "success" ? [10, 35, 14] : style === "medium" ? 16 : 9;
      navigator.vibrate(pattern);
    } catch {
      // Ignore blocked vibration policies
    }
  }
}
