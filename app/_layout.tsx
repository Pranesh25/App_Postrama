import "../global.css";
import React, { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, Stack, useRootNavigationState, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme as nwColorScheme } from "nativewind";
import { Platform, Pressable, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AnimatedTabBar } from "@/components/AnimatedTabBar";
import { SplashScreen } from "@/components/SplashScreen";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { CallProvider } from "@/providers/CallProvider";

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("Postrama route error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: "#000000",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            gap: 14,
          }}
        >
          <Text style={{ color: "#f5f0e6", fontSize: 18, fontWeight: "800" }}>
            Something went wrong
          </Text>
          <Text style={{ color: "#9e9890", fontSize: 13, textAlign: "center" }}>
            Tap below to return safely to your feed.
          </Text>
          <View style={{ flexDirection: "row", gap: 12, marginTop: 6 }}>
            <Pressable
              onPress={() => {
                this.setState({ hasError: false });
                try {
                  router.replace("/");
                } catch {
                  if (Platform.OS === "web" && typeof window !== "undefined") {
                    window.location.href = "/";
                  }
                }
              }}
              style={{
                backgroundColor: "#fa8231",
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: "#000000", fontWeight: "800", fontSize: 13 }}>
                Go Home
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (Platform.OS === "web" && typeof window !== "undefined") {
                  window.location.reload();
                } else {
                  this.setState({ hasError: false });
                }
              }}
              style={{
                backgroundColor: "#141416",
                borderWidth: 1,
                borderColor: "#2e2c2a",
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: "#f5f0e6", fontWeight: "700", fontSize: 13 }}>
                Reload
              </Text>
            </Pressable>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

export const __BUILD_TAG = "20261231h";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 10,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PUBLIC_SEGMENTS = new Set([
  "auth",
  "reset-password",
  "terms",
  "privacy",
  "guidelines",
  "about",
  "contact",
  "landing",
  "down",
  "compete",
]);

const SPLASH_SESSION_KEY = "postrama_splash_shown_v1";

function shouldSkipSplashOnWeb(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  const path = window.location.pathname.toLowerCase();
  if (
    path.startsWith("/auth/callback") ||
    path.startsWith("/reset-password") ||
    path.startsWith("/terms") ||
    path.startsWith("/privacy") ||
    path.startsWith("/guidelines") ||
    path.startsWith("/about") ||
    path.startsWith("/contact") ||
    path.startsWith("/landing") ||
    path.startsWith("/down") ||
    path.startsWith("/compete")
  ) {
    return true;
  }
  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function markSplashShownOnWeb(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
  } catch {
    // Ignore storage access errors
  }
}

function RootNavigator() {
  const { isLoading, isAuthenticated, isGuest } = useAuth();
  const segments = useSegments();
  const rootNavState = useRootNavigationState();
  const [splashDone, setSplashDone] = useState(() => shouldSkipSplashOnWeb());

  // Lock OLED black dark mode across Web, iOS, and Android.
  useEffect(() => {
    try {
      nwColorScheme.set("dark");
    } catch {
      // Ignore if NativeWind colorScheme is not mutable on this runtime
    }
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.classList.add("dark");
      document.documentElement.style.backgroundColor = "#000000";
      document.body.style.backgroundColor = "#000000";
    }
  }, []);

  // Match twttr-clone-central/src/pages/Feed.tsx: unauthenticated users go
  // straight to /auth behind the splash screen unless they choose Browse as guest.
  useEffect(() => {
    if (isLoading || !rootNavState?.key) return;
    const topSegment = segments[0] ?? "";
    const onAuthRoute = PUBLIC_SEGMENTS.has(topSegment);

    if (!isAuthenticated && !isGuest && !onAuthRoute) {
      router.replace("/auth");
    }
  }, [isLoading, isAuthenticated, isGuest, segments, rootNavState?.key]);

  return (
    <View className="dark flex-1 bg-black" style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar style="light" />
      <AppErrorBoundary>
        <View style={{ flex: 1, backgroundColor: "#000000" }}>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: Platform.OS === "web" ? "none" : "slide_from_right",
              animationDuration: 220,
              contentStyle: {
                backgroundColor: "#000000",
              },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="feed" />
            <Stack.Screen name="auth" />
            <Stack.Screen name="auth/callback" />
            <Stack.Screen name="reset-password" />
            <Stack.Screen name="post/[postId]" />
            <Stack.Screen name="profile/[username]" />
            <Stack.Screen name="hashtag/[tag]" />
            <Stack.Screen name="trending" />
            <Stack.Screen name="community/[communityId]" />
            <Stack.Screen name="community/[communityId]/members" />
            <Stack.Screen name="messages/[conversationId]" />
            <Stack.Screen name="blog/index" />
            <Stack.Screen name="blog/write" />
            <Stack.Screen name="blog/archive" />
            <Stack.Screen name="blog/author/[username]" />
            <Stack.Screen name="blog/[articleId]" />
            <Stack.Screen name="video" />
            <Stack.Screen name="itch" />
            <Stack.Screen name="itch/[itchId]" />
            <Stack.Screen name="journal" />
            <Stack.Screen name="leaderboards" />
            <Stack.Screen name="achievements" />
            <Stack.Screen name="live/index" />
            <Stack.Screen name="live/[streamId]" />
            <Stack.Screen name="community/postrama" />
            <Stack.Screen name="messages/postrama" />
            <Stack.Screen name="terms" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="guidelines" />
            <Stack.Screen name="about" />
            <Stack.Screen name="contact" />
            <Stack.Screen name="landing" />
            <Stack.Screen name="down" />
            <Stack.Screen name="compete" />
            <Stack.Screen name="shop" />
            <Stack.Screen
              name="compose"
              options={{
                presentation: "modal",
              }}
            />
          </Stack>
        </View>
      </AppErrorBoundary>

      <AnimatedTabBar />

      {!splashDone && (
        <SplashScreen
          ready={!isLoading}
          onFinish={() => {
            markSplashShownOnWeb();
            setSplashDone(true);
          }}
        />
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <CallProvider>
            <RootNavigator />
          </CallProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
