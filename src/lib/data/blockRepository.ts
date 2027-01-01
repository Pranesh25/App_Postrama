import { supabase } from "@/integrations/supabase/client";

export interface BlockedUserRow {
  block_id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  if (!blockerId || !blockedId || blockerId === blockedId) return;
  const { error } = await (supabase as any)
    .from("user_blocks")
    .upsert(
      { blocker_id: blockerId, blocked_id: blockedId },
      { onConflict: "blocker_id,blocked_id" }
    );
  if (error) throw error;
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<void> {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  const { error } = await (supabase as any)
    .from("user_blocks")
    .delete()
    .eq("blocker_id", blockerId)
    .eq("blocked_id", blockedId);
  if (error) throw error;
}

export async function listBlockedUsers(blockerId: string): Promise<BlockedUserRow[]> {
  if (!supabase || !blockerId) return [];
  const { data: rows, error } = await (supabase as any)
    .from("user_blocks")
    .select("id, blocked_id, created_at")
    .eq("blocker_id", blockerId)
    .order("created_at", { ascending: false });
  if (error || !rows || rows.length === 0) return [];

  const ids = Array.from(new Set((rows as any[]).map((r) => r.blocked_id).filter(Boolean)));
  const profMap = new Map<
    string,
    { username: string; display_name: string; avatar_url: string | null }
  >();
  if (ids.length > 0) {
    const { data: profs } = await supabase
      .from("public_profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", ids);
    (profs ?? []).forEach((p) => {
      if (p.id) {
        profMap.set(p.id, {
          username: p.username ?? "member",
          display_name: p.display_name ?? p.username ?? "Member",
          avatar_url: p.avatar_url ?? null,
        });
      }
    });
  }

  return (rows as any[]).map((r) => {
    const prof = profMap.get(r.blocked_id);
    return {
      block_id: r.id,
      user_id: r.blocked_id,
      username: prof?.username ?? "member",
      display_name: prof?.display_name ?? "Member",
      avatar_url: prof?.avatar_url ?? null,
      created_at: r.created_at,
    };
  });
}

export async function isUserBlockedByMe(
  blockerId: string,
  blockedId: string
): Promise<boolean> {
  if (!supabase || !blockerId || !blockedId) return false;
  const { data } = await (supabase as any)
    .from("user_blocks")
    .select("id")
    .eq("blocker_id", blockerId)
    .eq("blocked_id", blockedId)
    .maybeSingle();
  return Boolean(data);
}
