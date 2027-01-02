import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { completeAuthFromDeepLink } from "@/lib/auth/authRepository";
import { sanitizeNextPath } from "@/lib/utils/authRedirect";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Handles OAuth redirects safely across Web, iOS, and Android.
 * Immediately strips any ?code=... or #access_token=... from the browser
 * address bar so tokens never linger in Chrome/Safari URL bar or history.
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

    const run = async () => {
      // Read both query params (PKCE ?code=...) and any legacy #hash fragment on web,
      // then immediately scrub the address bar so nothing sensitive stays visible.
      let resolvedCode = code;
      let resolvedNext = next;
      let resolvedAccessToken = access_token;
      let resolvedRefreshToken = refresh_token;

      if (Platform.OS === "web" && typeof window !== "undefined") {
        // Consume any 0ms pre-boot callback snapshot captured by public/index.html
        const preboot = (window as unknown as {
          __POSTRAMA_AUTH_CALLBACK__?: { hash?: string; search?: string };
        }).__POSTRAMA_AUTH_CALLBACK__;
        if (preboot) {
          delete (window as unknown as { __POSTRAMA_AUTH_CALLBACK__?: unknown })
            .__POSTRAMA_AUTH_CALLBACK__;
        }

        const searchParams = new URLSearchParams(
          preboot?.search || window.location.search || ""
        );
        const rawSourceHash = preboot?.hash || window.location.hash || "";
        const rawHash = rawSourceHash.startsWith("#")
          ? rawSourceHash.slice(1)
          : rawSourceHash;
        const hashParams = new URLSearchParams(rawHash);

        resolvedCode = resolvedCode || searchParams.get("code") || undefined;
        resolvedNext = resolvedNext || searchParams.get("next") || undefined;
        resolvedAccessToken =
          resolvedAccessToken ||
          searchParams.get("access_token") ||
          hashParams.get("access_token") ||
          undefined;
        resolvedRefreshToken =
          resolvedRefreshToken ||
          searchParams.get("refresh_token") ||
          hashParams.get("refresh_token") ||
          undefined;

        // Immediately wipe tokens/code from the visible URL bar
        if (window.location.search || window.location.hash) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }

      const safeNext = sanitizeNextPath(resolvedNext);
      const qs = new URLSearchParams();
      if (resolvedCode) qs.set("code", resolvedCode);
      if (resolvedNext) qs.set("next", safeNext);
      if (resolvedAccessToken) qs.set("access_token", resolvedAccessToken);
      if (resolvedRefreshToken) qs.set("refresh_token", resolvedRefreshToken);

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

    void run();
    return () => {
      active = false;
    };
  }, [code, next, access_token, refresh_token, refreshUser]);

  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-black px-6 gap-4">
      <ActivityIndicator size="large" color="#fa8231" />
      <Text className="text-center text-sm text-[#f5f0e6]">{status}</Text>
    </SafeAreaView>
  );
}
