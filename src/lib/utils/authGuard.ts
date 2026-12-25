import { Alert } from "react-native";

/**
 * React Native replacement for twttr-clone-central/src/lib/utils/authGuard.ts.
 */
export function requireAuth(
  currentUserId: string | null | undefined,
  navigateToAuth: () => void
): boolean {
  if (!currentUserId || currentUserId.trim() === "") {
    Alert.alert("Sign in required", "Sign in to interact with posts.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign in", onPress: navigateToAuth },
    ]);
    return false;
  }
  return true;
}
