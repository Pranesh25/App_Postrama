import { supabase } from "@/integrations/supabase/client";

export type VideoPlaylistRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  videoCount: number;
  coverUrl: string | null;
};

type UntypedSb = {
  from: (table: string) => any;
};

function sb(): UntypedSb | null {
  return (supabase as unknown as UntypedSb) ?? null;
}

/**
 * Fetches all playlists belonging to a creator along with video count & latest cover thumbnail.
 */
export async function fetchUserPlaylists(userId: string): Promise<VideoPlaylistRow[]> {
  const client = sb();
  if (!client || !userId) return [];

  const { data: playlists, error } = await client
    .from("video_playlists")
    .select("id, user_id, title, description, created_at, updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error || !Array.isArray(playlists) || playlists.length === 0) return [];

  const ids = playlists.map((p: { id: string }) => p.id);
  const { data: items } = await client
    .from("video_playlist_items")
    .select("playlist_id, post_id, posts(thumbnail_url)")
    .in("playlist_id", ids)
    .order("added_at", { ascending: false });

  const counts = new Map<string, number>();
  const covers = new Map<string, string>();
  if (Array.isArray(items)) {
    for (const row of items as Array<{
      playlist_id: string;
      posts?: { thumbnail_url?: string | null } | null;
    }>) {
      counts.set(row.playlist_id, (counts.get(row.playlist_id) ?? 0) + 1);
      const thumb = row.posts?.thumbnail_url;
      if (thumb && !covers.has(row.playlist_id)) {
        covers.set(row.playlist_id, thumb);
      }
    }
  }

  return playlists.map(
    (p: {
      id: string;
      user_id: string;
      title: string;
      description: string | null;
      created_at: string;
      updated_at: string;
    }) => ({
      ...p,
      videoCount: counts.get(p.id) ?? 0,
      coverUrl: covers.get(p.id) ?? null,
    })
  );
}

export async function createPlaylist(
  userId: string,
  title: string,
  description?: string | null
): Promise<VideoPlaylistRow> {
  const client = sb();
  if (!client) throw new Error("Database not connected.");
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("Please enter a playlist name.");

  const { data, error } = await client
    .from("video_playlists")
    .insert({
      user_id: userId,
      title: cleanTitle,
      description: description?.trim() || null,
    })
    .select("id, user_id, title, description, created_at, updated_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not create playlist.");
  }

  return {
    ...(data as Omit<VideoPlaylistRow, "videoCount" | "coverUrl">),
    videoCount: 0,
    coverUrl: null,
  };
}

export async function deletePlaylist(playlistId: string): Promise<void> {
  const client = sb();
  if (!client || !playlistId) return;
  const { error } = await client
    .from("video_playlists")
    .delete()
    .eq("id", playlistId);
  if (error) throw new Error(error.message || "Could not delete playlist.");
}

export async function addVideoToPlaylist(
  playlistId: string,
  postId: string
): Promise<void> {
  const client = sb();
  if (!client || !playlistId || !postId) return;
  await client
    .from("video_playlist_items")
    .upsert(
      { playlist_id: playlistId, post_id: postId },
      { onConflict: "playlist_id,post_id", ignoreDuplicates: true }
    );
}
