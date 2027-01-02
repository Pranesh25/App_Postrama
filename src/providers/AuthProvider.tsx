import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  cancelPendingAccountDeletion,
  completeAuthFromDeepLink,
  loadActiveSession,
  requestPasswordReset,
  signInWithEmail,
  signInWithGoogle as signInWithGoogleOAuth,
  signOutAccount,
  signUpWithEmail,
  updateAccountPassword,
} from "@/lib/auth/authRepository";
import type { CurrentUserContext, DataSourceMode } from "@/lib/data/types";
import { AuthContext, type AuthContextValue } from "./authContext";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<CurrentUserContext | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [source, setSource] = useState<DataSourceMode>("supabase");
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const active = await loadActiveSession();
    setUser(active.user);
    setSource(active.source);
    await queryClient.invalidateQueries({ queryKey: ["current-user"] });
  }, [queryClient]);

  useEffect(() => {
    let mounted = true;
    loadActiveSession().then((active) => {
      if (!mounted) return;
      setUser(active.user);
      setSource(active.source);
      setIsLoading(false);
    });

    if (!supabase) {
      return () => {
        mounted = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        if (!mounted) return;
        setUser(null);
        setIsLoading(false);
        queryClient.invalidateQueries({ queryKey: ["current-user"] });
        return;
      }

      // Only reload when Supabase actually holds a session — never wipe user to null
      // on a transient network hiccup or race during navigation.
      if (!session?.user) return;

      loadActiveSession().then((active) => {
        if (!mounted) return;
        if (active.user) {
          setUser(active.user);
          setSource(active.source);
          queryClient.invalidateQueries({ queryKey: ["current-user"] });
        }
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  // Global native deep-link listener for auth callbacks & password resets.
  useEffect(() => {
    const handleUrl = async (url: string) => {
      const result = await completeAuthFromDeepLink(url);
      if (result.kind === "other") return;

      await refreshUser();

      if (result.kind === "reset-password") {
        router.replace("/reset-password");
        return;
      }

      if (result.kind === "callback") {
        if (result.ok) {
          router.replace(result.next as "/");
        } else {
          router.replace("/auth");
        }
      }
    };

    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) handleUrl(initialUrl);
    });

    const sub = Linking.addEventListener("url", ({ url }) => {
      handleUrl(url);
    });

    return () => sub.remove();
  }, [refreshUser]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await signInWithEmail(email, password);
      if (res.ok) {
        setIsGuest(false);
        setUser(res.user ?? null);
        setSource(res.source);
        await queryClient.invalidateQueries({ queryKey: ["current-user"] });
      }
      return res;
    },
    [queryClient]
  );

  const signInWithGoogle = useCallback(
    async (next?: string | null) => {
      return signInWithGoogleOAuth(next);
    },
    []
  );

  const signUp = useCallback(
    async (params: {
      username: string;
      email: string;
      password: string;
      next?: string | null;
    }) => {
      const res = await signUpWithEmail(params);
      if (res.ok && res.user) {
        setIsGuest(false);
        setUser(res.user);
        setSource(res.source);
        await queryClient.invalidateQueries({ queryKey: ["current-user"] });
      }
      return res;
    },
    [queryClient]
  );

  const signOut = useCallback(async () => {
    await signOutAccount();
    setUser(null);
    setIsGuest(false);
    await queryClient.invalidateQueries({ queryKey: ["current-user"] });
  }, [queryClient]);

  const continueAsGuest = useCallback(() => {
    setIsGuest(true);
  }, []);

  const exitGuest = useCallback(() => {
    setIsGuest(false);
  }, []);

  const cancelDeletion = useCallback(async () => {
    const res = await cancelPendingAccountDeletion();
    if (res.ok) {
      setUser(res.user ?? null);
      await queryClient.invalidateQueries({ queryKey: ["current-user"] });
    }
    return res;
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user?.id),
      isGuest,
      isLoading,
      source,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      continueAsGuest,
      exitGuest,
      cancelDeletion,
      requestReset: requestPasswordReset,
      updatePassword: updateAccountPassword,
      refreshUser,
    }),
    [
      user,
      isGuest,
      isLoading,
      source,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      continueAsGuest,
      exitGuest,
      cancelDeletion,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
