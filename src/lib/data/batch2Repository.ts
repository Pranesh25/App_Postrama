import { supabase } from "@/integrations/supabase/client";
import { sbGetProfilesByIds } from "./supabaseAdapter";
import type { PublicProfile } from "./types";

function requireClient() {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  return supabase;
}

const UNKNOWN_PROFILE: PublicProfile = {
  id: "",
  username: "member",
  display_name: "Member",
  avatar_url: null,
  created_at: new Date(0).toISOString(),
};

// Loose typed handle for tables added in migration `batch2_support_tables`
// until `src/integrations/supabase/types.ts` is regenerated.
function looseDb() {
  return requireClient() as unknown as {
    from: (table: string) => any;
  };
}

export const BLOG_CATEGORIES = [
  "Tech",
  "Design",
  "Business",
  "Opinion",
  "Education",
] as const;

export function estimateReadTime(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export async function createOrPublishArticle(input: {
  userId: string;
  title: string;
  content: string;
  summary?: string;
  tags: string[];
  status: "draft" | "published";
}): Promise<{ id: string }> {
  const client = looseDb();
  const title = input.title.trim();
  const content = input.content.trim();
  if (!title || !content) {
    throw new Error("Title and content are required.");
  }
  const summary = input.summary?.trim() || content.slice(0, 160);
  const { data, error } = await client
    .from("articles")
    .insert({
      user_id: input.userId,
      title,
      content,
      summary,
      meta_description: summary,
      tags: input.tags,
      read_time_minutes: estimateReadTime(content),
      status: input.status,
      published_at:
        input.status === "published" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return { id: data.id as string };
}

export interface AuthorArticleSummary {
  id: string;
  title: string;
  excerpt: string;
  tags: string[];
  read_time_minutes: number;
  published_at: string;
}

export async function fetchBlogAuthorWithArticles(username: string): Promise<{
  author: PublicProfile | null;
  articles: AuthorArticleSummary[];
}> {
  const client = looseDb();
  const { data: profile, error: pErr } = await client
    .from("public_profiles")
    .select("id, username, display_name, avatar_url, bio, created_at")
    .eq("username", username.trim())
    .maybeSingle();
  if (pErr) throw pErr;
  if (!profile) return { author: null, articles: [] };

  const { data: rows, error: aErr } = await client
    .from("articles")
    .select(
      "id, title, content, summary, meta_description, tags, read_time_minutes, published_at, created_at"
    )
    .eq("user_id", profile.id)
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (aErr) throw aErr;

  return {
    author: profile as PublicProfile,
    articles: (rows ?? []).map((a: any) => ({
      id: a.id,
      title: a.title,
      excerpt:
        a.meta_description ||
        a.summary ||
        String(a.content ?? "").replace(/<[^>]+>/g, "").slice(0, 140),
      tags: Array.isArray(a.tags) ? a.tags : [],
      read_time_minutes: a.read_time_minutes ?? 3,
      published_at: a.published_at || a.created_at,
    })),
  };
}

export interface ArchiveArticleRow {
  id: string;
  title: string;
  tags: string[];
  read_time_minutes: number;
  published_at: string | null;
  meta_description: string | null;
}

export async function listBlogArchive(
  category?: string | null
): Promise<ArchiveArticleRow[]> {
  const client = looseDb();
  let query = client
    .from("articles")
    .select(
      "id, title, tags, read_time_minutes, published_at, meta_description, summary"
    )
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (category && category !== "All") {
    query = query.contains("tags", [category]);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: row.id,
    title: row.title,
    tags: Array.isArray(row.tags) ? row.tags : [],
    read_time_minutes: row.read_time_minutes ?? 3,
    published_at: row.published_at ?? null,
    meta_description: row.meta_description || row.summary || null,
  }));
}

export interface ItchDetailItem {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  is_anonymous: boolean;
  is_featured: boolean;
  view_count: number;
  created_at: string;
  author: PublicProfile | null;
}

export interface ItchFixItem {
  id: string;
  itch_id: string;
  user_id: string;
  content: string;
  is_accepted: boolean;
  upvotes: number;
  created_at: string;
  author: PublicProfile;
}

export async function fetchItchDetail(itchId: string): Promise<{
  itch: ItchDetailItem | null;
  fixes: ItchFixItem[];
}> {
  const client = looseDb();
  const { data: itch, error: iErr } = await client
    .from("itches")
    .select(
      "id, user_id, title, description, category, status, is_anonymous, is_featured, view_count, created_at"
    )
    .eq("id", itchId)
    .maybeSingle();
  if (iErr) throw iErr;
  if (!itch) return { itch: null, fixes: [] };

  const { data: fixRows, error: fErr } = await client
    .from("itch_fixes")
    .select("id, itch_id, user_id, content, is_accepted, upvotes, created_at")
    .eq("itch_id", itchId)
    .order("is_accepted", { ascending: false })
    .order("created_at", { ascending: true });
  if (fErr) throw fErr;

  const ids = [
    ...(itch.is_anonymous ? [] : [itch.user_id]),
    ...(fixRows ?? []).map((f: any) => f.user_id),
  ];
  const profiles = await sbGetProfilesByIds(ids);

  return {
    itch: {
      id: itch.id,
      user_id: itch.user_id,
      title: itch.title,
      description: itch.description ?? "",
      category: itch.category ?? "General",
      status: itch.status ?? "open",
      is_anonymous: Boolean(itch.is_anonymous),
      is_featured: Boolean(itch.is_featured),
      view_count: itch.view_count ?? 0,
      created_at: itch.created_at,
      author: itch.is_anonymous
        ? null
        : (profiles[itch.user_id] ?? UNKNOWN_PROFILE),
    },
    fixes: (fixRows ?? []).map((f: any) => ({
      id: f.id,
      itch_id: f.itch_id,
      user_id: f.user_id,
      content: f.content,
      is_accepted: Boolean(f.is_accepted),
      upvotes: f.upvotes ?? 0,
      created_at: f.created_at,
      author: profiles[f.user_id] ?? UNKNOWN_PROFILE,
    })),
  };
}

export async function addItchFix(input: {
  itchId: string;
  userId: string;
  content: string;
}): Promise<void> {
  const client = looseDb();
  const { error } = await client.from("itch_fixes").insert({
    itch_id: input.itchId,
    user_id: input.userId,
    content: input.content.trim(),
  });
  if (error) throw error;
}

export async function toggleAcceptItchFix(
  fixId: string,
  accepted: boolean
): Promise<void> {
  const client = looseDb();
  const { error } = await client
    .from("itch_fixes")
    .update({ is_accepted: accepted })
    .eq("id", fixId);
  if (error) throw error;
}

export interface PlatformMessageItem {
  id: string;
  title: string | null;
  content: string;
  link: string | null;
  created_at: string;
}

export async function listPlatformMessages(): Promise<PlatformMessageItem[]> {
  const client = looseDb();
  const { data, error } = await client
    .from("platform_messages")
    .select("id, title, content, link, created_at")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as PlatformMessageItem[];
}

export async function checkIsAdmin(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  const client = looseDb();
  const { data } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return Boolean(data);
}

export interface PlatformAnnouncementItem {
  id: string;
  user_id: string;
  content: string;
  media_urls: string[] | null;
  created_at: string;
  likes: { id: string; user_id: string }[];
  commentCount: number;
}

export async function listPlatformAnnouncements(): Promise<
  PlatformAnnouncementItem[]
> {
  const client = looseDb();
  const { data, error } = await client
    .from("posts")
    .select("id, user_id, content, media_urls, created_at, likes (id, user_id), comments (id)")
    .eq("show_as_platform", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p: any) => ({
    id: p.id,
    user_id: p.user_id,
    content: p.content,
    media_urls: p.media_urls ?? null,
    created_at: p.created_at,
    likes: Array.isArray(p.likes) ? p.likes : [],
    commentCount: Array.isArray(p.comments) ? p.comments.length : 0,
  }));
}

export async function createPlatformAnnouncement(
  userId: string,
  content: string
): Promise<void> {
  const client = looseDb();
  const { error } = await client.from("posts").insert({
    user_id: userId,
    content: content.trim(),
    show_as_platform: true,
  });
  if (error) throw error;
}
