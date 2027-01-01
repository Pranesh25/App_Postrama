import { supabase } from "@/integrations/supabase/client";
import { isUuid } from "@/lib/seo";
import {
  canReadCommunityContent,
  privateThreadPreview,
} from "@/lib/communityAccess";
import { reportConnectionResult } from "./postRepository";
import { sbGetProfilesByIds } from "./supabaseAdapter";
import type {
  CommunityMemberItem,
  CommunityRef,
  PostItem,
  PublicProfile,
} from "./types";

function requireClient() {
  if (!supabase) {
    reportConnectionResult("unconfigured", "Supabase is not configured.");
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return supabase;
}

export async function listCommunities(
  viewerId: string | null
): Promise<CommunityRef[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("communities")
    .select("*")
    .order("member_count", { ascending: false });
  if (error) {
    reportConnectionResult("error", error.message);
    throw error;
  }
  reportConnectionResult("connected");

  let memberSet = new Set<string>();
  if (viewerId) {
    const { data: myRows } = await client
      .from("community_members")
      .select("community_id")
      .eq("user_id", viewerId);
    memberSet = new Set((myRows ?? []).map((r) => r.community_id));
  }

  return (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    visibility: c.visibility,
    created_by: c.created_by,
    member_count: c.member_count ?? 0,
    is_member: memberSet.has(c.id),
    is_banned: c.is_banned,
    created_at: c.created_at,
  }));
}

export async function fetchCommunityDetail(
  communityId: string,
  viewerId: string | null
): Promise<{
  community: CommunityRef | null;
  canRead: boolean;
  posts: PostItem[];
  titleOnlyPreviews: { id: string; title: string; created_at: string }[];
}> {
  const client = requireClient();
  const lookupCol = isUuid(communityId) ? "id" : "slug";
  const { data: comm, error: commError } = await client
    .from("communities")
    .select("*")
    .eq(lookupCol, communityId)
    .maybeSingle();
  if (commError) {
    reportConnectionResult("error", commError.message);
    throw commError;
  }
  if (!comm) {
    return {
      community: null,
      canRead: false,
      posts: [],
      titleOnlyPreviews: [],
    };
  }

  let isMember = false;
  if (viewerId) {
    const { data: mem } = await client
      .from("community_members")
      .select("id")
      .eq("community_id", comm.id)
      .eq("user_id", viewerId)
      .maybeSingle();
    isMember = Boolean(mem);
  }

  const canRead = canReadCommunityContent(
    comm.visibility,
    isMember,
    Boolean(viewerId) && comm.created_by === viewerId
  );

  if (!canRead) {
    // Private community: strictly title-only preview RPC, never full post payloads.
    const { data: previews } = await (
      client as unknown as {
        rpc: (
          fn: string,
          args: { _community_id: string }
        ) => Promise<{
          data: { id: string; title: string; created_at: string }[] | null;
        }>;
      }
    ).rpc("community_thread_previews", { _community_id: comm.id });

    return {
      community: {
        id: comm.id,
        slug: comm.slug,
        name: comm.name,
        description: comm.description,
        visibility: comm.visibility,
        created_by: comm.created_by,
        member_count: comm.member_count ?? 0,
        is_member: isMember,
        is_banned: comm.is_banned,
        rules: Array.isArray((comm as { rules?: string[] }).rules)
          ? ((comm as { rules?: string[] }).rules ?? [])
          : [],
        created_at: comm.created_at,
      },
      canRead: false,
      posts: [],
      titleOnlyPreviews: (previews ?? []).map(privateThreadPreview),
    };
  }

  const { data: posts, error: postsError } = await client
    .from("posts")
    .select(
      `*, public_profiles!posts_user_id_fkey (id, username, display_name, avatar_url, created_at), likes (id, user_id), comments (id, user_id), shares (id, user_id)`
    )
    .eq("community_id", comm.id)
    .order("created_at", { ascending: false })
    .limit(40);
  if (postsError) throw postsError;

  reportConnectionResult("connected");
  return {
    community: {
      id: comm.id,
      slug: comm.slug,
      name: comm.name,
      description: comm.description,
      visibility: comm.visibility,
      created_by: comm.created_by,
      member_count: comm.member_count ?? 0,
      is_member: isMember,
      is_banned: comm.is_banned,
      rules: Array.isArray((comm as { rules?: string[] }).rules)
        ? ((comm as { rules?: string[] }).rules ?? [])
        : [],
      created_at: comm.created_at,
    },
    canRead: true,
    posts: (posts ?? []) as unknown as PostItem[],
    titleOnlyPreviews: [],
  };
}

export async function toggleCommunityMembership(
  communityId: string,
  viewerId: string,
  currentlyMember: boolean,
  _profile: PublicProfile | null
): Promise<boolean> {
  const client = requireClient();
  if (currentlyMember) {
    const { error } = await client
      .from("community_members")
      .delete()
      .eq("community_id", communityId)
      .eq("user_id", viewerId);
    if (error) throw error;
    return false;
  }
  const { error } = await client
    .from("community_members")
    .insert({ community_id: communityId, user_id: viewerId });
  if (error) throw error;
  return true;
}

export async function createCommunity(input: {
  name: string;
  description: string;
  visibility: "public" | "private";
  creatorId: string;
  creatorProfile: PublicProfile | null;
}): Promise<CommunityRef> {
  const client = requireClient();
  const { data, error } = await client
    .from("communities")
    .insert({
      name: input.name.trim(),
      description: input.description.trim() || null,
      visibility: input.visibility,
      created_by: input.creatorId,
    })
    .select()
    .single();
  if (error) throw error;

  await client.from("community_members").insert({
    community_id: data.id,
    user_id: input.creatorId,
  });

  return {
    id: data.id,
    name: data.name,
    description: data.description,
    visibility: data.visibility,
    created_by: data.created_by,
    member_count: 1,
    is_member: true,
    is_banned: data.is_banned,
    created_at: data.created_at,
  };
}

export async function listCommunityMembers(
  communityId: string,
  searchQuery = ""
): Promise<CommunityMemberItem[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("community_members")
    .select("id, community_id, user_id, joined_at")
    .eq("community_id", communityId)
    .order("joined_at", { ascending: true })
    .limit(60);
  if (error) throw error;

  const profiles = await sbGetProfilesByIds((data ?? []).map((m) => m.user_id));

  const mapped: CommunityMemberItem[] = (data ?? [])
    .map((m) => {
      const p = profiles[m.user_id];
      if (!p) return null;
      return {
        id: m.id,
        community_id: m.community_id,
        user_id: m.user_id,
        joined_at: m.joined_at,
        profile: p,
      } as CommunityMemberItem;
    })
    .filter((x): x is CommunityMemberItem => Boolean(x));

  const q = searchQuery.trim().toLowerCase();
  if (!q) return mapped;
  return mapped.filter(
    (m) =>
      m.profile.username.toLowerCase().includes(q) ||
      m.profile.display_name.toLowerCase().includes(q)
  );
}

export async function removeCommunityMember(
  communityId: string,
  memberUserId: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from("community_members")
    .delete()
    .eq("community_id", communityId)
    .eq("user_id", memberUserId);
  if (error) throw error;
}
