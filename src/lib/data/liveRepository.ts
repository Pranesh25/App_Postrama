import { supabase } from "@/integrations/supabase/client";
import { reportConnectionResult } from "./postRepository";
import { sbGetProfilesByIds } from "./supabaseAdapter";
import type { PublicProfile } from "./types";

export interface LiveStreamItem {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string;
  viewer_count: number;
  total_views: number;
  is_active: boolean;
  started_at: string;
  host: PublicProfile;
}

export interface LiveChatMessage {
  id: string;
  stream_id: string;
  sender: string;
  content: string;
  created_at: string;
}

function requireClient() {
  if (!supabase) {
    reportConnectionResult("unconfigured", "Supabase is not configured.");
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return supabase;
}

const UNKNOWN_HOST: PublicProfile = {
  id: "",
  username: "host",
  display_name: "Host",
  avatar_url: null,
  created_at: new Date(0).toISOString(),
};

export async function listLiveStreams(
  category?: string | null
): Promise<LiveStreamItem[]> {
  const client = requireClient();
  let query = client
    .from("live_streams")
    .select(
      "id, user_id, title, description, category, viewer_count, total_views, is_active, started_at"
    )
    .order("is_active", { ascending: false })
    .order("viewer_count", { ascending: false })
    .limit(30);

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
  const profiles = await sbGetProfilesByIds(rows.map((s) => s.user_id));

  return rows.map((s) => ({
    id: s.id,
    user_id: s.user_id,
    title: s.title,
    description: s.description,
    category: s.category || "Chat",
    viewer_count: s.viewer_count ?? 0,
    total_views: s.total_views ?? 0,
    is_active: Boolean(s.is_active),
    started_at: s.started_at,
    host: profiles[s.user_id] ?? UNKNOWN_HOST,
  }));
}

export async function fetchLiveStreamById(
  streamId: string
): Promise<LiveStreamItem | null> {
  const client = requireClient();
  const { data, error } = await client
    .from("live_streams")
    .select(
      "id, user_id, title, description, category, viewer_count, total_views, is_active, started_at"
    )
    .eq("id", streamId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const profiles = await sbGetProfilesByIds([data.user_id]);
  return {
    id: data.id,
    user_id: data.user_id,
    title: data.title,
    description: data.description,
    category: data.category || "Chat",
    viewer_count: data.viewer_count ?? 0,
    total_views: data.total_views ?? 0,
    is_active: Boolean(data.is_active),
    started_at: data.started_at,
    host: profiles[data.user_id] ?? UNKNOWN_HOST,
  };
}

export async function fetchLiveChat(streamId: string): Promise<LiveChatMessage[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("live_comments")
    .select("id, stream_id, user_id, content, created_at")
    .eq("stream_id", streamId)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;

  const rows = data ?? [];
  const profiles = await sbGetProfilesByIds(rows.map((r) => r.user_id));

  return rows.map((r) => ({
    id: r.id,
    stream_id: r.stream_id,
    sender: profiles[r.user_id]?.username ?? "member",
    content: r.content,
    created_at: r.created_at,
  }));
}

export async function sendLiveChatMessage(
  streamId: string,
  userId: string,
  content: string
): Promise<LiveChatMessage> {
  const client = requireClient();
  const { data, error } = await client
    .from("live_comments")
    .insert({
      stream_id: streamId,
      user_id: userId,
      content: content.trim(),
    })
    .select("id, stream_id, user_id, content, created_at")
    .single();
  if (error) throw error;

  const profiles = await sbGetProfilesByIds([data.user_id]);
  return {
    id: data.id,
    stream_id: data.stream_id,
    sender: profiles[data.user_id]?.username ?? "member",
    content: data.content,
    created_at: data.created_at,
  };
}
