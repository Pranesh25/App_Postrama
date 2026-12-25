import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { completeAuthFromDeepLink } from "@/lib/auth/authRepository";
import { sanitizeNextPath } from "@/lib/utils/authRedirect";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Phase 2 — 1-to-1 refactor of twttr-clone-central/src/pages/AuthCallback.tsx.
 * Handles deep-link redirects: com.postrama.app://auth/callback?code=...&next=/...
 */
export default function AuthCallbackScreen() {
  const { code, next, access_token, refresh_token } = useLocalSearchParams<{
    code?: string;
    next?: string;
    access_token?: string;
    refresh_token?: string;
  }>();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState("Signing you in...");

  useEffect(() => {
    let active = true;
    const safeNext = sanitizeNextPath(next);

    const run = async () => {
      const qs = new URLSearchParams();
      if (code) qs.set("code", code);
      if (next) qs.set("next", safeNext);
      if (access_token) qs.set("access_token", access_token);
      if (refresh_token) qs.set("refresh_token", refresh_token);

      const syntheticUrl = `com.postrama.app://auth/callback?${qs.toString()}`;
      const result = await completeAuthFromDeepLink(syntheticUrl);
      await refreshUser();

      if (!active) return;

      if (result.ok) {
        router.replace(result.next as "/");
      } else {
        setStatus(result.error || "Sign-in could not be completed.");
        setTimeout(() => {
          router.replace("/auth");
        }, 1200);
      }
    };

    run();
    return () => {
      active = false;
    };
  }, [code, next, access_token, refresh_token, refreshUser]);

  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-featured-bg px-6 gap-4">
      <ActivityIndicator size="large" color="#fa8231" />
      <Text className="text-center text-sm text-featured-fg">{status}</Text>
    </SafeAreaView>
  );
}
