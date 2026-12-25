import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  supabase,
} from "@/integrations/supabase/client";
import { reportConnectionResult } from "./postRepository";
import { sbGetProfilesByIds } from "./supabaseAdapter";
import type { PublicProfile } from "./types";

export interface BlogArticleItem {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  tags: string[];
  read_time_minutes: number;
  published_at: string;
  status: "published";
  author: PublicProfile;
}

export interface ClipItem {
  id: string;
  title: string;
  category: string;
  duration_seconds: number;
  views: number;
  likes: number;
  author: PublicProfile;
  media_url?: string | null;
}

export interface ItchItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: "open" | "solved" | string;
  views: number;
  created_at: string;
  author: PublicProfile | null;
  is_anonymous?: boolean;
}

export interface JournalEntry {
  id: string;
  entry_date: string;
  title: string;
  content: string;
  tags?: string[];
  word_count?: number;
  created_at: string;
}

export interface LeaderboardRow {
  rank: number;
  user: PublicProfile;
  score: number;
  metricLabel: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  icon: "flame" | "award" | "message" | "users" | "book" | "sparkles";
  progress: number;
  target: number;
  unlocked: boolean;
}

function requireClient() {
  if (!supabase) {
    reportConnectionResult("unconfigured", "Supabase is not configured.");
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return supabase;
}

const UNKNOWN_AUTHOR: PublicProfile = {
  id: "",
  username: "member",
  display_name: "Member",
  avatar_url: null,
  created_at: new Date(0).toISOString(),
};

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, "").trim();

const formatLocalDate = (daysAgo: number) => {
  const dt = new Date(Date.now() - daysAgo * 86_400_000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/**
 * Fetches published-only blog articles with pagination (per AGENTS.md blog discovery rule).
 */
export async function listPublishedArticles(
  tag?: string | null,
  page = 0,
  pageSize = 20
): Promise<BlogArticleItem[]> {
  const client = requireClient();
  const from = Math.max(0, page) * pageSize;
  const to = from + pageSize - 1;

  let query = client
    .from("articles")
    .select(
      "id, title, content, read_time_minutes, published_at, created_at, user_id, tags, status"
    )
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(from, to);

  if (tag && tag !== "All") {
    query = query.contains("tags", [tag]);
  }

  const { data, error } = await query;
  if (error) {
    reportConnectionResult("error", error.message);
    throw error;
  }
  reportConnectionResult("connected");

  const rows = data ?? [];
  const profiles = await sbGetProfilesByIds(rows.map((a) => a.user_id));

  return rows.map((a) => {
    const plain = stripHtml(a.content || "");
    return {
      id: a.id,
      title: a.title,
      excerpt: plain.slice(0, 140),
      body: plain,
      tags: Array.isArray(a.tags) ? a.tags : [],
      read_time_minutes: a.read_time_minutes ?? 3,
      published_at: a.published_at || a.created_at,
      status: "published",
      author: profiles[a.user_id] ?? UNKNOWN_AUTHOR,
    };
  });
}

export async function fetchArticleById(
  articleId: string
): Promise<BlogArticleItem | null> {
  const client = requireClient();
  const { data, error } = await client
    .from("articles")
    .select(
      "id, title, content, read_time_minutes, published_at, created_at, user_id, tags, status"
    )
    .eq("id", articleId)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const profiles = await sbGetProfilesByIds([data.user_id]);
  const plain = stripHtml(data.content || "");
  return {
    id: data.id,
    title: data.title,
    excerpt: plain.slice(0, 140),
    body: plain,
    tags: Array.isArray(data.tags) ? data.tags : [],
    read_time_minutes: data.read_time_minutes ?? 3,
    published_at: data.published_at || data.created_at,
    status: "published",
    author: profiles[data.user_id] ?? UNKNOWN_AUTHOR,
  };
}

/**
 * Fetches live clip posts (video posts marked is_clip=true, excluding private communities).
 */
export async function listClips(category?: string | null): Promise<ClipItem[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("posts")
    .select(
      `id, user_id, title, content, media_urls, video_duration, view_count, likes (id), public_profiles!posts_user_id_fkey (id, username, display_name, avatar_url, created_at)`
    )
    .eq("is_clip", true)
    .is("community_id", null)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) {
    reportConnectionResult("error", error.message);
    throw error;
  }
  reportConnectionResult("connected");

  const mapped: ClipItem[] = (data ?? []).map((p) => {
    const row = p as unknown as {
      id: string;
      title?: string | null;
      content: string;
      media_urls?: string[] | null;
      video_duration?: number | null;
      view_count?: number | null;
      likes?: { id: string }[];
      public_profiles?: PublicProfile | null;
    };
    return {
      id: row.id,
      title: row.title || row.content.slice(0, 60) || "Untitled Clip",
      category: category && category !== "all" ? category : "newest",
      duration_seconds: row.video_duration ?? 0,
      views: row.view_count ?? 0,
      likes: row.likes?.length ?? 0,
      author: row.public_profiles ?? UNKNOWN_AUTHOR,
      media_url: row.media_urls?.[0] ?? null,
    };
  });
  return mapped;
}

/**
 * Fetches live Itches from Supabase `itches` table.
 */
export async function listItches(category?: string | null): Promise<ItchItem[]> {
  const client = requireClient();
  let query = client
    .from("itches")
    .select("id, user_id, title, description, category, status, view_count, is_anonymous, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (category && category !== "All") {
    query = query.eq("category", category);
  }

  const { data, error } = await query;
  if (error) {
    reportConnectionResult("error", error.message);
    throw error;
  }
  reportConnectionResult("connected");

  const rows = data ?? [];
  const publicUserIds = rows
    .filter((r) => !r.is_anonymous)
    .map((r) => r.user_id);
  const profiles = await sbGetProfilesByIds(publicUserIds);

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? "",
    category: r.category ?? "General",
    status: r.status ?? "open",
    views: r.view_count ?? 0,
    created_at: r.created_at ?? new Date().toISOString(),
    is_anonymous: Boolean(r.is_anonymous),
    author: r.is_anonymous ? null : (profiles[r.user_id] ?? UNKNOWN_AUTHOR),
  }));
}

export async function listJournalEntries(
  userId: string | null
): Promise<JournalEntry[]> {
  if (!userId) return [];
  const client = requireClient();
  const { data, error } = await client
    .from("journal_entries")
    .select("id, entry_date, title, content, tags, word_count, created_at")
    .eq("user_id", userId)
    .order("entry_date", { ascending: false })
    .limit(100);
  if (error) {
    reportConnectionResult("error", error.message);
    throw error;
  }
  reportConnectionResult("connected");
  return (data ?? []).map((e) => ({
    id: e.id,
    entry_date: e.entry_date,
    title: e.title ?? "Untitled entry",
    content: e.content,
    tags: e.tags ?? [],
    word_count: e.word_count ?? 0,
    created_at: e.created_at,
  }));
}

export async function addJournalEntry(input: {
  userId: string;
  title: string;
  content: string;
  tags?: string[];
}): Promise<JournalEntry> {
  const client = requireClient();
  const words = input.content
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const { data, error } = await client
    .from("journal_entries")
    .insert({
      user_id: input.userId,
      entry_date: formatLocalDate(0),
      title: input.title.trim(),
      content: input.content.trim(),
      tags: input.tags ?? [],
      word_count: words,
    })
    .select("id, entry_date, title, content, tags, word_count, created_at")
    .single();
  if (error) throw error;
  return {
    id: data.id,
    entry_date: data.entry_date,
    title: data.title ?? "Untitled entry",
    content: data.content,
    tags: data.tags ?? [],
    word_count: data.word_count ?? words,
    created_at: data.created_at,
  };
}

export function computeJournalStreak(entries: JournalEntry[]): number {
  if (entries.length === 0) return 0;
  const dateSet = new Set(entries.map((e) => e.entry_date));
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const day = formatLocalDate(i);
    if (dateSet.has(day)) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

const LEADERBOARD_VIEWS = {
  active: { view: "leaderboard_most_active_weekly", field: "activity_score", label: "pts" },
  loved: { view: "leaderboard_most_loved", field: "total_likes", label: "likes" },
  rising: { view: "leaderboard_rising_stars", field: "new_followers", label: "new followers" },
  engagers: { view: "leaderboard_top_engagers", field: "total_comments", label: "replies" },
  inviters: { view: "leaderboard_top_inviters", field: "referrals", label: "invites" },
} as const;

export async function fetchLeaderboard(
  tab: keyof typeof LEADERBOARD_VIEWS
): Promise<LeaderboardRow[]> {
  const client = requireClient();
  const cfg = LEADERBOARD_VIEWS[tab];
  const session = (await client.auth.getSession()).data.session;
  const token = session?.access_token || SUPABASE_ANON_KEY;

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/${cfg.view}?limit=50`,
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
    }
  );
  if (!response.ok) {
    const errText = `Leaderboard request failed (${response.status})`;
    reportConnectionResult("error", errText);
    throw new Error(errText);
  }
  reportConnectionResult("connected");

  const entries = (await response.json()) as Record<string, unknown>[];
  return entries.map((entry, idx) => ({
    rank: idx + 1,
    user: {
      id: String(entry.user_id ?? idx),
      username: String(entry.username ?? "member"),
      display_name: String(entry.display_name ?? entry.username ?? "Member"),
      avatar_url: (entry.avatar_url as string | null) ?? null,
      created_at: new Date().toISOString(),
    },
    score: Number(entry[cfg.field] ?? 0),
    metricLabel: cfg.label,
  }));
}

export async function fetchUserAchievements(
  userId: string | null
): Promise<AchievementItem[]> {
  if (!userId) return [];
  const client = requireClient();

  const [postsRes, followersRes, commentsRes, streamsRes, badgesRes] =
    await Promise.all([
      client.from("posts").select("id", { count: "exact", head: true }).eq("user_id", userId),
      client.from("follows").select("id", { count: "exact", head: true }).eq("following_id", userId),
      client.from("comments").select("id", { count: "exact", head: true }).eq("user_id", userId),
      client.from("live_streams").select("id", { count: "exact", head: true }).eq("user_id", userId),
      client.from("user_badges").select("badge_type").eq("user_id", userId),
    ]);

  const anyErr =
    postsRes.error ||
    followersRes.error ||
    commentsRes.error ||
    streamsRes.error ||
    badgesRes.error;
  if (anyErr) {
    reportConnectionResult("error", anyErr.message);
    throw anyErr;
  }
  reportConnectionResult("connected");

  const postCount = postsRes.count ?? 0;
  const followerCount = followersRes.count ?? 0;
  const commentCount = commentsRes.count ?? 0;
  const streamCount = streamsRes.count ?? 0;
  const badgeTypes = new Set((badgesRes.data ?? []).map((b) => b.badge_type));

  return [
    {
      id: "ach-early",
      title: "Early Adopter",
      description: "Joined Postrama during the early adopter window.",
      icon: "sparkles",
      progress: badgeTypes.has("early_adopter") ? 1 : 0,
      target: 1,
      unlocked: badgeTypes.has("early_adopter"),
    },
    {
      id: "ach-first-post",
      title: "First Signal",
      description: "Publish your first post on Postrama.",
      icon: "flame",
      progress: Math.min(postCount, 1),
      target: 1,
      unlocked: postCount >= 1,
    },
    {
      id: "ach-followers-10",
      title: "Rising Voice",
      description: "Reach 10 followers on your profile.",
      icon: "users",
      progress: Math.min(followerCount, 10),
      target: 10,
      unlocked: followerCount >= 10,
    },
    {
      id: "ach-comments-10",
      title: "Conversation Starter",
      description: "Post 10 replies across Postrama threads.",
      icon: "message",
      progress: Math.min(commentCount, 10),
      target: 10,
      unlocked: commentCount >= 10,
    },
    {
      id: "ach-first-stream",
      title: "On Air",
      description: "Host your first live stream.",
      icon: "award",
      progress: Math.min(streamCount, 1),
      target: 1,
      unlocked: streamCount >= 1,
    },
  ];
}
