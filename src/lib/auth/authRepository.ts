import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import {
  clearAllAuthStorageKeys,
  supabase,
} from "@/integrations/supabase/client";
import type { CurrentUserContext, DataSourceMode } from "@/lib/data/types";
import {
  getAuthRedirectUrl,
  parseAuthDeepLink,
  sanitizeNextPath,
} from "@/lib/utils/authRedirect";

const REFERRAL_KEY = "postrama_referral_code_v1";

function buildAuthRedirectUrl(path: "auth/callback" | "reset-password", next?: string | null): string {
  if (path === "reset-password") {
    return Platform.OS === "web"
      ? Linking.createURL("reset-password")
      : getAuthRedirectUrl("reset-password");
  }
  const safeNext = sanitizeNextPath(next);
  return Platform.OS === "web"
    ? Linking.createURL("auth/callback", { queryParams: { next: safeNext } })
    : `${getAuthRedirectUrl("auth/callback")}?next=${encodeURIComponent(safeNext)}`;
}

export interface AuthActionResult {
  ok: boolean;
  source: DataSourceMode;
  message?: string;
  alreadyExists?: boolean;
  needsEmailVerification?: boolean;
  pendingDeletionDate?: string | null;
  user?: CurrentUserContext | null;
}

export async function savePendingReferralCode(code: string): Promise<void> {
  await AsyncStorage.setItem(REFERRAL_KEY, code);
}

export async function consumePendingReferralCode(): Promise<string | null> {
  const code = await AsyncStorage.getItem(REFERRAL_KEY);
  if (code) await AsyncStorage.removeItem(REFERRAL_KEY);
  return code;
}

export async function loadActiveSession(): Promise<{
  user: CurrentUserContext | null;
  source: DataSourceMode;
}> {
  if (!supabase) {
    return { user: null, source: "supabase" };
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      return { user: null, source: "supabase" };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "id, username, display_name, avatar_url, created_at, posting_banned_until"
      )
      .eq("id", session.user.id)
      .maybeSingle();

    return {
      source: "supabase",
      user: {
        id: session.user.id,
        profile: profile
          ? {
              id: profile.id,
              username: profile.username,
              display_name: profile.display_name,
              avatar_url: profile.avatar_url,
              created_at: profile.created_at,
            }
          : {
              // Rule: never prefill username or display name from email.
              id: session.user.id,
              username: "member",
              display_name: "Member",
              avatar_url: null,
              created_at: session.user.created_at,
            },
        tier: "free",
        postingBannedUntil:
          (profile as { posting_banned_until?: string | null } | null)
            ?.posting_banned_until ?? null,
      },
    };
  } catch {
    return { user: null, source: "supabase" };
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  const normalized = email.trim().toLowerCase();

  if (!supabase) {
    return {
      ok: false,
      source: "supabase",
      message: "Supabase is not configured. Check EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalized,
      password,
    });
    if (error) {
      return { ok: false, source: "supabase", message: error.message };
    }

    if (data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_suspended, suspension_reason, deletion_scheduled_at")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profile?.is_suspended && profile.suspension_reason === "pending_deletion") {
        return {
          ok: false,
          source: "supabase",
          pendingDeletionDate:
            (profile as { deletion_scheduled_at?: string | null })
              .deletion_scheduled_at ?? "soon",
          message: "Account is scheduled for permanent deletion.",
        };
      }

      if (profile?.is_suspended) {
        await supabase.auth.signOut();
        return {
          ok: false,
          source: "supabase",
          message:
            profile.suspension_reason ||
            "Your account has been suspended for violating community guidelines.",
        };
      }

      const referralCode = await consumePendingReferralCode();
      if (referralCode) {
        try {
          await supabase.functions.invoke("track-referral", {
            body: { referralCode, referredUserId: data.user.id },
          });
        } catch {
          // Non-blocking referral tracking.
        }
      }
    }

    const active = await loadActiveSession();
    return { ok: true, source: "supabase", user: active.user };
  } catch (err) {
    return {
      ok: false,
      source: "supabase",
      message: err instanceof Error ? err.message : "Could not reach Postrama auth server.",
    };
  }
}

export async function signInWithGoogle(
  next?: string | null
): Promise<AuthActionResult> {
  const safeNext = sanitizeNextPath(next);

  if (!supabase) {
    return {
      ok: false,
      source: "supabase",
      message:
        "Supabase is not configured. Check EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  try {
    const redirectTo = buildAuthRedirectUrl("auth/callback", safeNext);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error) {
      return { ok: false, source: "supabase", message: error.message };
    }
    if (!data?.url) {
      return {
        ok: false,
        source: "supabase",
        message: "Could not start Google sign-in. Check Supabase OAuth settings.",
      };
    }

    await Linking.openURL(data.url);
    return {
      ok: true,
      source: "supabase",
      message: "Opening Google sign-in...",
    };
  } catch (err) {
    return {
      ok: false,
      source: "supabase",
      message:
        err instanceof Error
          ? err.message
          : "Could not reach Postrama auth server.",
    };
  }
}

export async function cancelPendingAccountDeletion(): Promise<AuthActionResult> {
  if (!supabase) {
    return { ok: false, source: "supabase", message: "Supabase is not configured." };
  }
  const { error } = await (
    supabase as unknown as {
      rpc: (name: string) => Promise<{ error: { message: string } | null }>;
    }
  ).rpc("cancel_account_deletion");
  if (error) {
    await supabase.auth.signOut();
    return { ok: false, source: "supabase", message: error.message };
  }
  const active = await loadActiveSession();
  return {
    ok: true,
    source: "supabase",
    user: active.user,
    message: "Your account has been restored.",
  };
}

export async function signUpWithEmail(params: {
  username: string;
  email: string;
  password: string;
  next?: string | null;
}): Promise<AuthActionResult> {
  const normalized = params.email.trim().toLowerCase();
  const safeNext = sanitizeNextPath(params.next);

  if (!supabase) {
    return {
      ok: false,
      source: "supabase",
      message: "Supabase is not configured.",
    };
  }

  try {
    const redirectTo = buildAuthRedirectUrl("auth/callback", safeNext);
    const { data, error } = await supabase.auth.signUp({
      email: normalized,
      password: params.password,
      options: {
        emailRedirectTo: redirectTo,
        data: { username: params.username.trim() },
      },
    });
    if (error) {
      return { ok: false, source: "supabase", message: error.message };
    }

    // Mirror Auth.tsx email-enumeration guard.
    if (data.user?.identities && data.user.identities.length === 0) {
      return {
        ok: false,
        source: "supabase",
        alreadyExists: true,
        message: `${normalized} is already registered. Please sign in instead.`,
      };
    }

    return {
      ok: true,
      source: "supabase",
      needsEmailVerification: true,
      message: `We sent a verification link to ${normalized}. Open your email and tap the link to return to Postrama.`,
    };
  } catch (err) {
    return {
      ok: false,
      source: "supabase",
      message: err instanceof Error ? err.message : "Could not reach Postrama auth server.",
    };
  }
}

export async function requestPasswordReset(
  email: string
): Promise<AuthActionResult> {
  const normalized = email.trim().toLowerCase();
  const redirectTo = buildAuthRedirectUrl("reset-password");

  if (!supabase) {
    return { ok: false, source: "supabase", message: "Supabase is not configured." };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
      redirectTo,
    });
    if (error) {
      return { ok: false, source: "supabase", message: error.message };
    }
    return {
      ok: true,
      source: "supabase",
      message: `If an account exists for ${normalized}, we sent a password reset link.`,
    };
  } catch (err) {
    return {
      ok: false,
      source: "supabase",
      message: err instanceof Error ? err.message : "Could not send reset link",
    };
  }
}

export async function updateAccountPassword(
  newPassword: string
): Promise<AuthActionResult> {
  if (!supabase) {
    return { ok: false, source: "supabase", message: "Supabase is not configured." };
  }

  try {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, source: "supabase", message: error.message };
    }
    return {
      ok: true,
      source: "supabase",
      message: "Password updated. You're signed in.",
    };
  } catch (err) {
    return {
      ok: false,
      source: "supabase",
      message:
        err instanceof Error ? err.message : "Could not update password",
    };
  }
}

export async function signOutAccount(): Promise<void> {
  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Proceed to clear both SecureStore and AsyncStorage anyway.
    }
  }
  await clearAllAuthStorageKeys();
}

/**
 * Completes Supabase auth sessions opened via deep link
 * (com.postrama.app://auth/callback or com.postrama.app://reset-password).
 */
export async function completeAuthFromDeepLink(url: string): Promise<{
  kind: "callback" | "reset-password" | "other";
  next: string;
  ok: boolean;
  error?: string;
}> {
  const parsed = parseAuthDeepLink(url);
  if (parsed.kind === "other") {
    return { kind: "other", next: parsed.next, ok: false };
  }

  if (!supabase) {
    return {
      kind: parsed.kind,
      next: parsed.next,
      ok: false,
      error: "Supabase is not configured.",
    };
  }

  try {
    if (parsed.code) {
      const { error } = await supabase.auth.exchangeCodeForSession(parsed.code);
      if (error) {
        return {
          kind: parsed.kind,
          next: parsed.next,
          ok: false,
          error: error.message,
        };
      }
      return { kind: parsed.kind, next: parsed.next, ok: true };
    }

    if (parsed.accessToken && parsed.refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: parsed.accessToken,
        refresh_token: parsed.refreshToken,
      });
      if (error) {
        return {
          kind: parsed.kind,
          next: parsed.next,
          ok: false,
          error: error.message,
        };
      }
      return { kind: parsed.kind, next: parsed.next, ok: true };
    }

    return { kind: parsed.kind, next: parsed.next, ok: true };
  } catch (err) {
    return {
      kind: parsed.kind,
      next: parsed.next,
      ok: false,
      error: err instanceof Error ? err.message : "Auth link error",
    };
  }
}
