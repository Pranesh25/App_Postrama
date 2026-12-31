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

export interface LiveStreamGuest {
  id: string;
  stream_id: string;
  user_id: string;
  is_muted: boolean;
  is_camera_on: boolean;
  slot_index: number;
  joined_at: string;
  profile: PublicProfile;
}

export const MAX_LIVE_GUESTS = 3;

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

interface RawGuestRow {
  id: string;
  stream_id: string;
  user_id: string;
  is_muted: boolean;
  is_camera_on: boolean;
  slot_index: number;
  joined_at: string;
}

export async function fetchLiveGuests(
  streamId: string
): Promise<LiveStreamGuest[]> {
  const client = requireClient();
  const { data, error } = await (client as any)
    .from("live_stream_guests")
    .select("id, stream_id, user_id, is_muted, is_camera_on, slot_index, joined_at")
    .eq("stream_id", streamId)
    .order("slot_index", { ascending: true })
    .order("joined_at", { ascending: true })
    .limit(MAX_LIVE_GUESTS);

  if (error) throw error;
  const rows = (data ?? []) as RawGuestRow[];
  if (rows.length === 0) return [];

  const profiles = await sbGetProfilesByIds(rows.map((r) => r.user_id));
  return rows.map((r) => ({
    ...r,
    profile: profiles[r.user_id] ?? {
      ...UNKNOWN_HOST,
      id: r.user_id,
      username: "guest",
      display_name: "Guest",
    },
  }));
}

export async function addLiveGuest(
  streamId: string,
  userId: string,
  slotIndex: number
): Promise<void> {
  const client = requireClient();
  const clampedSlot = Math.min(MAX_LIVE_GUESTS, Math.max(1, slotIndex));
  const { error } = await (client as any)
    .from("live_stream_guests")
    .insert({
      stream_id: streamId,
      user_id: userId,
      slot_index: clampedSlot,
      is_muted: false,
      is_camera_on: true,
    });
  if (error) throw error;
}

export async function toggleLiveGuestMute(
  guestId: string,
  isMuted: boolean
): Promise<void> {
  const client = requireClient();
  const { error } = await (client as any)
    .from("live_stream_guests")
    .update({ is_muted: isMuted })
    .eq("id", guestId);
  if (error) throw error;
}

export async function removeLiveGuest(guestId: string): Promise<void> {
  const client = requireClient();
  const { error } = await (client as any)
    .from("live_stream_guests")
    .delete()
    .eq("id", guestId);
  if (error) throw error;
}

export async function searchCreatorsForLive(
  query: string,
  excludeIds: string[]
): Promise<PublicProfile[]> {
  const client = requireClient();
  const trimmed = query.trim().replace(/^@/, "");
  let req = client
    .from("public_profiles")
    .select("id, username, display_name, avatar_url, created_at")
    .limit(20);

  if (trimmed) {
    req = req.or(`username.ilike.%${trimmed}%,display_name.ilike.%${trimmed}%`);
  }

  const { data, error } = await req;
  if (error) throw error;

  const excluded = new Set(excludeIds.filter(Boolean));
  return ((data ?? []) as Array<{
    id: string | null;
    username: string | null;
    display_name: string | null;
    avatar_url: string | null;
    created_at: string | null;
  }>)
    .filter((p) => p.id && !excluded.has(p.id))
    .map((p) => ({
      id: p.id as string,
      username: p.username || "creator",
      display_name: p.display_name || p.username || "Creator",
      avatar_url: p.avatar_url ?? null,
      created_at: p.created_at || new Date(0).toISOString(),
    }));
}
