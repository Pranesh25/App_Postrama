import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { Database } from "./types";

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || "";
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

/**
 * True when both public Supabase env vars are provided.
 * Never ship SUPABASE_SERVICE_ROLE_KEY in client code — RLS enforces security.
 */
export const isSupabaseConfigured =
  SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;

const SECURE_STORE_MAX_BYTES = 1800;
const REQUEST_TIMEOUT_MS = 10000;
const TRACKED_AUTH_KEYS_KEY = "postrama_auth_tracked_keys_v1";

async function trackAuthKey(key: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(TRACKED_AUTH_KEYS_KEY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (!list.includes(key)) {
      await AsyncStorage.setItem(
        TRACKED_AUTH_KEYS_KEY,
        JSON.stringify([...list, key])
      );
    }
  } catch {
    // Best-effort tracking only.
  }
}

/**
 * Clears an auth key from BOTH SecureStore and AsyncStorage on native platforms
 * (and AsyncStorage on web) so no stale token copy can ever survive a write or sign-out.
 */
export async function clearAuthStorageKey(key: string): Promise<void> {
  if (Platform.OS !== "web") {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore if SecureStore unavailable or key absent.
    }
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors.
  }
}

/**
 * Explicitly clears every tracked Supabase auth key from both SecureStore and AsyncStorage.
 */
export async function clearAllAuthStorageKeys(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(TRACKED_AUTH_KEYS_KEY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    await Promise.all(list.map((k) => clearAuthStorageKey(k)));
    await AsyncStorage.removeItem(TRACKED_AUTH_KEYS_KEY);
  } catch {
    // Best-effort cleanup on sign-out.
  }
}

const isWebSSR =
  Platform.OS === "web" &&
  !(typeof globalThis !== "undefined" && "HTMLElement" in globalThis);

/**
 * Auth storage adapter:
 * - No-ops safely during Expo Router Node SSR when browser globals don't exist.
 * - Uses expo-secure-store on native iOS/Android for encrypted session tokens.
 * - Falls back cleanly to AsyncStorage when a serialized session exceeds
 *   SecureStore's ~2 KB limit (or if SecureStore is unavailable).
 * - Always clears the alternate store on write AND clears both stores on sign-out.
 */
const safeAuthStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (isWebSSR) return null;
    if (Platform.OS === "web") {
      return AsyncStorage.getItem(key);
    }
    try {
      const value = await SecureStore.getItemAsync(key);
      if (value !== null) return value;
    } catch {
      // Fallback to AsyncStorage if SecureStore is unavailable in simulator/env.
    }
    return AsyncStorage.getItem(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (isWebSSR) return;
    await trackAuthKey(key);
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(key, value);
      return;
    }
    // Always wipe both copies first so a refreshed token never gets shadowed by stale data.
    await clearAuthStorageKey(key);
    if (value.length <= SECURE_STORE_MAX_BYTES) {
      try {
        await SecureStore.setItemAsync(key, value);
        return;
      } catch {
        // Fallback below.
      }
    }
    await AsyncStorage.setItem(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    if (isWebSSR) return;
    await clearAuthStorageKey(key);
  },
};

/**
 * Wraps fetch with an abort timeout so unreachable endpoints fail promptly
 * with a clear error message instead of hanging indefinitely.
 */
const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, {
      ...init,
      signal: init?.signal ?? controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: {
        fetch: fetchWithTimeout,
      },
      auth: {
        storage: safeAuthStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
