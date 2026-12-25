import * as Linking from "expo-linking";

/**
 * Custom URL scheme matching app.json and twttr-clone-central/NATIVE_APP_INTEGRATION.md.
 * Can be overridden via EXPO_PUBLIC_AUTH_SCHEME if you later switch to "postrama".
 */
export const AUTH_SCHEME =
  process.env.EXPO_PUBLIC_AUTH_SCHEME?.trim() || "com.postrama.app";

/**
 * Builds a native deep-link redirect URL for Supabase Auth emails & OAuth.
 * Examples:
 * - getAuthRedirectUrl("auth/callback") -> "com.postrama.app://auth/callback"
 * - getAuthRedirectUrl("reset-password") -> "com.postrama.app://reset-password"
 */
export function getAuthRedirectUrl(path: string): string {
  const cleanPath = path.replace(/^\/+/, "");
  return `${AUTH_SCHEME}://${cleanPath}`;
}

/**
 * Validates relative in-app navigation targets (mirrors Auth.tsx & AuthCallback.tsx).
 * Only allows single-leading-slash paths; rejects protocol-relative "//..." URLs.
 */
export function sanitizeNextPath(nextRaw?: string | null): string {
  if (nextRaw && /^\/(?!\/)/.test(nextRaw)) {
    return nextRaw;
  }
  return "/";
}

export interface ParsedAuthLink {
  kind: "callback" | "reset-password" | "other";
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  next: string;
}

/**
 * Parses PKCE (?code=...) and implicit (#access_token=...&refresh_token=...)
 * params from incoming deep links without relying on browser location globals.
 */
export function parseAuthDeepLink(url: string): ParsedAuthLink {
  let code: string | null = null;
  let accessToken: string | null = null;
  let refreshToken: string | null = null;
  let nextRaw: string | null = null;

  try {
    const parsed = Linking.parse(url);
    const qp = parsed.queryParams ?? {};
    if (typeof qp.code === "string") code = qp.code;
    if (typeof qp.next === "string") nextRaw = qp.next;
    if (typeof qp.access_token === "string") accessToken = qp.access_token;
    if (typeof qp.refresh_token === "string") refreshToken = qp.refresh_token;
  } catch {
    // Fallback to manual parsing below.
  }

  const hashIdx = url.indexOf("#");
  if (hashIdx !== -1) {
    const hashParams = new URLSearchParams(url.slice(hashIdx + 1));
    accessToken = accessToken ?? hashParams.get("access_token");
    refreshToken = refreshToken ?? hashParams.get("refresh_token");
    code = code ?? hashParams.get("code");
    nextRaw = nextRaw ?? hashParams.get("next");
  }

  const lower = url.toLowerCase();
  const kind: ParsedAuthLink["kind"] = lower.includes("reset-password")
    ? "reset-password"
    : lower.includes("auth/callback") || code || accessToken
      ? "callback"
      : "other";

  return {
    kind,
    code,
    accessToken,
    refreshToken,
    next: sanitizeNextPath(nextRaw),
  };
}
