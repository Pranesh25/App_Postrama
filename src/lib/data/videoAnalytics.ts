import { Platform } from "react-native";
import { supabase } from "@/integrations/supabase/client";

const ANON_SESSION_STORAGE_KEY = "postrama_viewer_session_key";

let cachedAnonKey: string | null = null;

function generateRandomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Returns a stable viewer session key for 24h view deduplication & watch analytics.
 * Logged-in users use `user:<id>`, guests get a persistent anonymous key in localStorage.
 */
export function getViewerSessionKey(userId?: string | null): string {
  if (userId && userId.trim().length > 0) {
    return `user:${userId.trim()}`;
  }
  if (cachedAnonKey) return cachedAnonKey;

  if (Platform.OS === "web" && typeof window !== "undefined") {
    try {
      const existing = window.localStorage.getItem(ANON_SESSION_STORAGE_KEY);
      if (existing && existing.length >= 6) {
        cachedAnonKey = existing;
        return existing;
      }
      const created = `anon:${generateRandomId()}`;
      window.localStorage.setItem(ANON_SESSION_STORAGE_KEY, created);
      cachedAnonKey = created;
      return created;
    } catch {
      // Fallback to in-memory key if storage is unavailable
    }
  }

  cachedAnonKey = `anon:${generateRandomId()}`;
  return cachedAnonKey;
}

/**
 * Calls the Postgres RPC to count 1 real playback view (guest OR signed-in),
 * deduplicated per (post_id, session_key, day).
 * Returns true if view_count was incremented.
 */
export async function trackPlaybackView(
  postId: string,
  userId?: string | null
): Promise<boolean> {
  if (!supabase || !postId) return false;
  try {
    const sessionKey = getViewerSessionKey(userId);
    const { data, error } = await (supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: unknown; error: unknown }>)("record_video_playback_view", {
      p_post_id: postId,
      p_session_key: sessionKey,
    });
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

/**
 * Records a lightweight watch-time & retention bucket heartbeat.
 */
export async function sendWatchHeartbeat(params: {
  postId: string;
  userId?: string | null;
  watchedDelta: number;
  currentSecond: number;
  durationSeconds: number;
}): Promise<void> {
  if (!supabase || !params.postId) return;
  const delta = Math.max(0, Math.min(30, Number(params.watchedDelta) || 0));
  const currentSec = Math.max(0, Number(params.currentSecond) || 0);
  const duration = Math.max(0, Number(params.durationSeconds) || 0);
  if (delta <= 0 && currentSec <= 0) return;

  try {
    const sessionKey = getViewerSessionKey(params.userId);
    await (supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: unknown; error: unknown }>)("record_video_heartbeat", {
      p_post_id: params.postId,
      p_session_key: sessionKey,
      p_watched_delta: Math.round(delta * 10) / 10,
      p_current_second: Math.round(currentSec * 10) / 10,
      p_duration: Math.round(duration * 10) / 10,
    });
  } catch {
    // Non-blocking analytics heartbeat
  }
}

export type VideoWatchStats = {
  postId: string;
  totalWatchedSeconds: number;
  sessionsCount: number;
  avgPctWatched: number;
  /** 10 normalized retention points (0..100%) across video duration 0% -> 100% */
  retentionCurve: number[];
};

export type ChannelWatchAnalytics = {
  totalWatchHours: number;
  totalWatchedSeconds: number;
  avgPctWatched: number;
  byPostId: Record<string, VideoWatchStats>;
};

type WatchSessionRow = {
  post_id: string;
  duration_seconds: number | null;
  watched_seconds: number | null;
  max_second_reached: number | null;
  bucket_hits: Record<string, number> | null;
};

/**
 * Aggregates real watch-time, avg % watched, and 10-point retention curves
 * for all of a creator's videos (creator-only via RLS).
 */
export async function fetchChannelWatchAnalytics(
  postIds: string[]
): Promise<ChannelWatchAnalytics> {
  const empty: ChannelWatchAnalytics = {
    totalWatchHours: 0,
    totalWatchedSeconds: 0,
    avgPctWatched: 0,
    byPostId: {},
  };
  if (!supabase || postIds.length === 0) return empty;

  const { data, error } = await (supabase as unknown as {
    from: (table: string) => {
      select: (cols: string) => {
        in: (col: string, values: string[]) => Promise<{ data: unknown[] | null; error: unknown }>;
      };
    };
  })
    .from("video_watch_sessions")
    .select("post_id, duration_seconds, watched_seconds, max_second_reached, bucket_hits")
    .in("post_id", postIds);

  if (error || !data || data.length === 0) return empty;

  const rows = data as unknown as WatchSessionRow[];
  const grouped = new Map<
    string,
    {
      totalWatched: number;
      pctSum: number;
      pctCount: number;
      sessions: number;
      buckets: number[];
    }
  >();

  let grandTotalSeconds = 0;
  let grandPctSum = 0;
  let grandPctCount = 0;

  for (const row of rows) {
    const pid = row.post_id;
    let entry = grouped.get(pid);
    if (!entry) {
      entry = {
        totalWatched: 0,
        pctSum: 0,
        pctCount: 0,
        sessions: 0,
        buckets: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      };
      grouped.set(pid, entry);
    }

    const watched = Math.max(0, Number(row.watched_seconds ?? 0));
    const dur = Math.max(0, Number(row.duration_seconds ?? 0));
    const maxSec = Math.max(0, Number(row.max_second_reached ?? 0));

    entry.totalWatched += watched;
    entry.sessions += 1;
    grandTotalSeconds += watched;

    if (dur > 0) {
      const pct = Math.min(100, (maxSec / dur) * 100);
      entry.pctSum += pct;
      entry.pctCount += 1;
      grandPctSum += pct;
      grandPctCount += 1;

      // Mark every bucket reached so retention curve reflects viewer drop-off accurately
      const maxBucket = Math.min(9, Math.floor((Math.min(dur, maxSec) / dur) * 10));
      for (let b = 0; b <= maxBucket; b += 1) {
        entry.buckets[b] += 1;
      }
    } else if (row.bucket_hits && typeof row.bucket_hits === "object") {
      for (let b = 0; b < 10; b += 1) {
        const hit = Number(row.bucket_hits[String(b)] ?? 0);
        if (hit > 0) entry.buckets[b] += 1;
      }
    }
  }

  const byPostId: Record<string, VideoWatchStats> = {};
  grouped.forEach((entry, pid) => {
    const base = Math.max(1, entry.buckets[0] || entry.sessions);
    const retentionCurve = entry.buckets.map((count) =>
      Math.round(Math.min(100, (count / base) * 100))
    );
    byPostId[pid] = {
      postId: pid,
      totalWatchedSeconds: Math.round(entry.totalWatched),
      sessionsCount: entry.sessions,
      avgPctWatched:
        entry.pctCount > 0 ? Math.round(entry.pctSum / entry.pctCount) : 0,
      retentionCurve,
    };
  });

  return {
    totalWatchHours: Math.round((grandTotalSeconds / 3600) * 100) / 100,
    totalWatchedSeconds: Math.round(grandTotalSeconds),
    avgPctWatched: grandPctCount > 0 ? Math.round(grandPctSum / grandPctCount) : 0,
    byPostId,
  };
}
