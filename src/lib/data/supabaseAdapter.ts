import { supabase } from "@/integrations/supabase/client";
import { isUuid } from "@/lib/seo";
import {
  canReadCommunityContent,
  privateThreadPreview,
} from "@/lib/communityAccess";
import { extractHashtags, extractMentions } from "@/lib/utils/textParser";
import {
  PrivateCommunityError,
  type CommentItem,
  type CreateCommentInput,
  type CreatePostInput,
  type CurrentUserContext,
  type HashtagSummary,
  type PostItem,
  type PublicProfile,
} from "./types";

const escapeLikePattern = (str: string): string =>
  str.replace(/[%_\\]/g, "\\$&");

/**
 * Live Supabase queries ported from twttr-clone-central:
 * - src/pages/Post.tsx
 * - src/components/feed/PostCard.tsx
 * - src/components/feed/PostDetailDialog.tsx
 * - src/components/feed/Poll.tsx
 * - src/components/feed/CreatePost.tsx
 * - src/lib/utils/persistMentionsHashtags.ts
 */

function requireClient() {
  if (!supabase) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return supabase;
}

export async function sbGetCurrentUser(): Promise<CurrentUserContext> {
  const client = requireClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return { id: null, profile: null, tier: "free", postingBannedUntil: null };
  }

  const { data: profile } = await client
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio, location, created_at, posting_banned_until, username_changed_at, deletion_scheduled_at")
    .eq("id", user.id)
    .maybeSingle();

  const p = profile as unknown as {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    bio?: string | null;
    location?: string | null;
    created_at: string;
    posting_banned_until?: string | null;
    username_changed_at?: string | null;
    deletion_scheduled_at?: string | null;
  } | null;

  return {
    id: user.id,
    profile: p
      ? {
          id: p.id,
          username: p.username,
          display_name: p.display_name,
          avatar_url: p.avatar_url,
          bio: p.bio ?? null,
          location: p.location ?? null,
          created_at: p.created_at,
          username_changed_at: p.username_changed_at ?? null,
          deletion_scheduled_at: p.deletion_scheduled_at ?? null,
        }
      : null,
    tier: "free",
    postingBannedUntil: p?.posting_banned_until ?? null,
  };
}

export async function sbGetPostById(
  postId: string,
  currentUserId: string | null
): Promise<PostItem> {
  const client = requireClient();

  // Step 1: check community visibility BEFORE querying full post payload (mirrors Post.tsx).
  const lookupCol = isUuid(postId) ? "id" : "slug";
  const { data: reference, error: referenceError } = await client
    .from("posts")
    .select("id, title, created_at, community_id")
    .eq(lookupCol, postId)
    .single();
  if (referenceError) throw referenceError;
  const resolvedPostId = reference.id;

  if (reference.community_id) {
    const { data: community, error: communityError } = await client
      .from("communities")
      .select("id, visibility, created_by")
      .eq("id", reference.community_id)
      .single();
    if (communityError) throw communityError;

    const { data: membership } = currentUserId
      ? await client
          .from("community_members")
          .select("id")
          .eq("community_id", community.id)
          .eq("user_id", currentUserId)
          .maybeSingle()
      : { data: null };

    const canRead = canReadCommunityContent(
      community.visibility,
      Boolean(membership),
      Boolean(currentUserId) && community.created_by === currentUserId
    );
    if (!canRead) {
      throw new PrivateCommunityError(privateThreadPreview(reference));
    }
  }

  // Step 2: authorized full post fetch.
  const { data, error } = await client
    .from("posts")
    .select(
      `
      *,
      public_profiles!posts_user_id_fkey (
        id,
        username,
        display_name,
        avatar_url,
        created_at
      ),
      likes (id, user_id),
      comments (id, user_id),
      shares (id, user_id)
    `
    )
    .eq("id", resolvedPostId)
    .single();
  if (error) throw error;

  return data as unknown as PostItem;
}

export async function sbGetComments(postId: string): Promise<CommentItem[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("comments")
    .select(
      `
      *,
      public_profiles!comments_user_id_fkey (
        id,
        username,
        display_name,
        avatar_url,
        created_at
      )
    `
    )
    .eq("post_id", postId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CommentItem[];
}

async function sbPersistHashtagsAndMentions(opts: {
  text: string;
  sourceType: "post" | "comment";
  sourceId: string;
  authorId: string;
}) {
  const client = requireClient();
  const tags = extractHashtags(opts.text);
  for (const tag of tags) {
    const { data: hashtag } = await client
      .from("hashtags")
      .upsert({ tag }, { onConflict: "tag" })
      .select("id")
      .single();
    if (!hashtag) continue;
    if (opts.sourceType === "post") {
      await client
        .from("post_hashtags")
        .upsert(
          { post_id: opts.sourceId, hashtag_id: hashtag.id },
          { onConflict: "post_id,hashtag_id", ignoreDuplicates: true }
        );
    } else {
      await client
        .from("comment_hashtags")
        .upsert(
          { comment_id: opts.sourceId, hashtag_id: hashtag.id },
          { onConflict: "comment_id,hashtag_id", ignoreDuplicates: true }
        );
    }
  }

  const usernames = extractMentions(opts.text);
  if (usernames.length > 0) {
    const { data: profiles } = await client
      .from("public_profiles")
      .select("id, username")
      .in("username", usernames);
    const rows = (profiles ?? [])
      .filter((p) => p.id !== opts.authorId)
      .map((p) => ({
        mentioner_id: opts.authorId,
        mentioned_id: p.id as string,
        source_type: opts.sourceType,
        source_id: opts.sourceId,
      }));
    if (rows.length > 0) {
      await client.from("mentions").upsert(rows, {
        onConflict: "mentioned_id,source_type,source_id",
        ignoreDuplicates: true,
      });
    }
  }
}

export async function sbCreatePost(input: CreatePostInput): Promise<PostItem> {
  const client = requireClient();
  const cleanOptions = (input.pollOptions ?? [])
    .map((o) => o.trim())
    .filter(Boolean);

  const { data: inserted, error } = await client
    .from("posts")
    .insert({
      user_id: input.userId,
      content: input.content.trim(),
      title: input.title ?? null,
      is_poll: Boolean(input.isPoll && cleanOptions.length >= 2),
      poll_options: input.isPoll ? cleanOptions : [],
      poll_votes: input.isPoll ? {} : null,
      media_urls:
        input.mediaUrls && input.mediaUrls.length > 0 ? input.mediaUrls : null,
      media_type: input.mediaType ?? null,
      thumbnail_url: input.thumbnailUrl ?? null,
      is_clip: Boolean(input.isClip),
      community_id: input.communityId ?? null,
      is_locked: Boolean(
        input.isLocked && input.unlockPrice && input.unlockPrice >= 10
      ),
      unlock_price: input.isLocked ? (input.unlockPrice ?? null) : null,
      preview_text:
        input.isLocked && input.previewText?.trim()
          ? input.previewText.trim()
          : null,
    })
    .select()
    .single();
  if (error) throw error;

  await sbPersistHashtagsAndMentions({
    text: input.content,
    sourceType: "post",
    sourceId: inserted.id,
    authorId: input.userId,
  });

  await client.functions.invoke("update-engagement", {
    body: { action: "increment_posts" },
  });

  return sbGetPostById(inserted.id, input.userId);
}

export async function sbToggleLike(
  postId: string,
  userId: string,
  currentlyLiked: boolean,
  postAuthorId: string
): Promise<void> {
  const client = requireClient();
  if (currentlyLiked) {
    await client
      .from("likes")
      .delete()
      .eq("post_id", postId)
      .eq("user_id", userId);
    await client.functions.invoke("update-engagement", {
      body: { action: "decrement_likes", targetUserId: postAuthorId },
    });
  } else {
    await client.from("likes").insert({ post_id: postId, user_id: userId });
    await client.functions.invoke("update-engagement", {
      body: { action: "increment_likes", targetUserId: postAuthorId },
    });
  }
}

export async function sbVotePoll(
  postId: string,
  currentVotes: Record<string, string[]>,
  optionIndex: number,
  userId: string
): Promise<Record<string, string[]>> {
  const client = requireClient();
  const nextVotes: Record<string, string[]> = { ...currentVotes };
  const key = String(optionIndex);
  nextVotes[key] = [...(nextVotes[key] ?? []), userId];

  const { error } = await client
    .from("posts")
    .update({ poll_votes: nextVotes })
    .eq("id", postId);
  if (error) throw error;
  return nextVotes;
}

export async function sbCreateComment(
  input: CreateCommentInput
): Promise<{ id: string }> {
  const client = requireClient();
  const { data: inserted, error } = await client
    .from("comments")
    .insert({
      post_id: input.postId,
      user_id: input.userId,
      content: input.content.trim(),
      parent_id: input.parentId ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;

  await sbPersistHashtagsAndMentions({
    text: input.content.trim(),
    sourceType: "comment",
    sourceId: inserted.id,
    authorId: input.userId,
  });

  return inserted;
}

export async function sbUpdateComment(
  commentId: string,
  content: string
): Promise<void> {
  const client = requireClient();
  const now = new Date().toISOString();
  const { error } = await client
    .from("comments")
    .update({ content: content.trim(), updated_at: now, edited_at: now })
    .eq("id", commentId);
  if (error) throw error;
}

export async function sbDeleteComment(commentId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from("comments").delete().eq("id", commentId);
  if (error) throw error;
}

export async function sbDeletePost(postId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from("posts").delete().eq("id", postId);
  if (error) throw error;
}

export async function sbIsCommunityBanned(
  communityId: string
): Promise<boolean> {
  const client = requireClient();
  const { data } = await client
    .from("communities")
    .select("is_banned")
    .eq("id", communityId)
    .maybeSingle();
  return data?.is_banned === true;
}

export async function sbRecordPostView(
  postId: string,
  viewerId: string
): Promise<void> {
  const client = requireClient();
  await client.from("post_views").upsert(
    { post_id: postId, viewer_id: viewerId, viewed_at: new Date().toISOString() },
    { onConflict: "post_id,viewer_id", ignoreDuplicates: true }
  );
}

// ---------- Phase 3: Feed, Search, Hashtags, Trending, Profile ----------

const POST_SELECT = `
  *,
  public_profiles!posts_user_id_fkey (
    id,
    username,
    display_name,
    avatar_url,
    created_at
  ),
  likes (id, user_id),
  comments (id, user_id),
  shares (id, user_id)
`;

export async function sbListFeedPosts(): Promise<PostItem[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("posts")
    .select(POST_SELECT)
    .is("community_id", null)
    .or("media_type.is.null,media_type.neq.video")
    .eq("is_clip", false)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data ?? []) as unknown as PostItem[];
}

export async function sbGetTrendingHashtags(): Promise<HashtagSummary[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("hashtags")
    .select("id, tag, usage_count")
    .order("usage_count", { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []).map((h) => ({
    id: h.id,
    tag: h.tag,
    usage_count: h.usage_count ?? 0,
  }));
}

export async function sbGetPostsByHashtag(tag: string): Promise<PostItem[]> {
  const client = requireClient();
  const normalized = tag.trim().toLowerCase().replace(/^#/, "");
  const { data: hashtag } = await client
    .from("hashtags")
    .select("id")
    .eq("tag", normalized)
    .maybeSingle();
  if (!hashtag?.id) return [];

  const { data, error } = await client
    .from("post_hashtags")
    .select(`post_id, posts!inner (${POST_SELECT})`)
    .eq("hashtag_id", hashtag.id)
    .order("post_id", { ascending: false })
    .limit(40);
  if (error) throw error;

  return (data ?? [])
    .map((row) => (row as unknown as { posts?: PostItem }).posts)
    .filter((p): p is PostItem => Boolean(p) && !p?.community_id);
}

export async function sbSearchAll(query: string): Promise<{
  users: PublicProfile[];
  posts: PostItem[];
  hashtags: HashtagSummary[];
}> {
  const client = requireClient();
  const safeQuery = escapeLikePattern(query.trim().slice(0, 100));
  if (!safeQuery) return { users: [], posts: [], hashtags: [] };

  const [usersRes, postsRes, tagsRes] = await Promise.all([
    client
      .from("public_profiles")
      .select("id, username, display_name, avatar_url, created_at, bio")
      .or(`username.ilike.%${safeQuery}%,display_name.ilike.%${safeQuery}%`)
      .limit(20),
    client
      .from("posts")
      .select(POST_SELECT)
      .is("community_id", null)
      .ilike("content", `%${safeQuery}%`)
      .order("created_at", { ascending: false })
      .limit(20),
    client
      .from("hashtags")
      .select("id, tag, usage_count")
      .ilike("tag", `%${escapeLikePattern(query.trim().replace(/^#/, ""))}%`)
      .order("usage_count", { ascending: false })
      .limit(15),
  ]);

  return {
    users: (usersRes.data ?? []) as unknown as PublicProfile[],
    posts: (postsRes.data ?? []) as unknown as PostItem[],
    hashtags: (tagsRes.data ?? []).map((h) => ({
      id: h.id,
      tag: h.tag,
      usage_count: h.usage_count ?? 0,
    })),
  };
}

export async function sbGetProfileByUsername(
  username: string,
  viewerId: string | null
): Promise<PublicProfile | null> {
  const client = requireClient();
  const { data, error } = await client
    .from("public_profiles")
    .select("id, username, display_name, avatar_url, created_at, bio, hero_video_url, hero_image_url")
    .eq("username", username.trim())
    .maybeSingle();
  if (error) throw error;
  if (!data?.id) return null;

  const [followRowRes, followersCountRes, followingCountRes] = await Promise.all([
    viewerId && viewerId !== data.id
      ? client
          .from("follows")
          .select("id")
          .eq("follower_id", viewerId)
          .eq("following_id", data.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    client
      .from("follows")
      .select("id", { count: "exact", head: true })
      .eq("following_id", data.id),
    client
      .from("follows")
      .select("id", { count: "exact", head: true })
      .eq("follower_id", data.id),
  ]);

  const isFollowing = Boolean(followRowRes.data);

  return {
    id: data.id,
    username: data.username ?? username,
    display_name: data.display_name ?? data.username ?? username,
    avatar_url: data.avatar_url ?? null,
    created_at: data.created_at ?? new Date().toISOString(),
    bio: (data as { bio?: string | null }).bio ?? null,
    hero_video_url: (data as { hero_video_url?: string | null }).hero_video_url ?? null,
    hero_image_url: (data as { hero_image_url?: string | null }).hero_image_url ?? null,
    followers_count: followersCountRes.count ?? 0,
    following_count: followingCountRes.count ?? 0,
    is_following: isFollowing,
  };
}

export async function sbGetPostsByUserId(userId: string): Promise<PostItem[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("posts")
    .select(POST_SELECT)
    .eq("user_id", userId)
    .is("community_id", null)
    .or("media_type.is.null,media_type.neq.video")
    .eq("is_clip", false)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data ?? []) as unknown as PostItem[];
}

export async function sbToggleFollow(
  targetUserId: string,
  viewerId: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  const client = requireClient();
  if (currentlyFollowing) {
    await client
      .from("follows")
      .delete()
      .eq("follower_id", viewerId)
      .eq("following_id", targetUserId);
    return false;
  }
  await client
    .from("follows")
    .insert({ follower_id: viewerId, following_id: targetUserId });
  return true;
}

export async function sbUpdateProfile(
  userId: string,
  updates: {
    display_name?: string;
    username?: string;
    bio?: string;
    location?: string;
    deletion_scheduled_at?: string | null;
  }
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from("profiles")
    .update(updates)
    .eq("id", userId);
  if (error) throw error;
}

export async function sbGetFollowingIds(viewerId: string): Promise<string[]> {
  if (!viewerId) return [];
  const client = requireClient();
  const { data, error } = await client
    .from("follows")
    .select("following_id")
    .eq("follower_id", viewerId);
  if (error) throw error;
  return (data ?? []).map((row) => row.following_id);
}

export async function sbGetProfilesByIds(
  ids: string[]
): Promise<Record<string, PublicProfile>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return {};
  const client = requireClient();
  const { data, error } = await client
    .from("public_profiles")
    .select("id, username, display_name, avatar_url, created_at, bio")
    .in("id", unique);
  if (error) throw error;
  const map: Record<string, PublicProfile> = {};
  (data ?? []).forEach((p) => {
    if (!p.id) return;
    map[p.id] = {
      id: p.id,
      username: p.username ?? "member",
      display_name: p.display_name ?? p.username ?? "Member",
      avatar_url: p.avatar_url ?? null,
      created_at: p.created_at ?? new Date().toISOString(),
      bio: (p as { bio?: string | null }).bio ?? null,
    };
  });
  return map;
}

export async function sbGetPreferences(userId: string) {
  const client = requireClient();
  const { data, error } = await client
    .from("user_settings")
    .select(
      "all_notifications, like_notifications, community_notifications, email_notifications, push_notifications, mention_notifications, follow_notifications, dm_notifications, comment_notifications, private_profile, show_online_status, searchable, dm_permission"
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return {
    allNotifications: data?.all_notifications ?? true,
    likeNotifications: data?.like_notifications ?? true,
    communityNotifications: data?.community_notifications ?? true,
    emailNotifications: data?.email_notifications ?? true,
    pushNotifications: data?.push_notifications ?? true,
    mentionNotifications: data?.mention_notifications ?? true,
    followNotifications: data?.follow_notifications ?? true,
    dmNotifications: data?.dm_notifications ?? true,
    commentNotifications: data?.comment_notifications ?? true,
    privateProfile: data?.private_profile ?? false,
    showOnlineStatus: data?.show_online_status ?? true,
    searchable: data?.searchable ?? true,
    dmPermission: (data?.dm_permission === "followers" ||
    data?.dm_permission === "nobody"
      ? data.dm_permission
      : "everyone") as "everyone" | "followers" | "nobody",
  };
}

export async function sbUpdatePreferences(
  userId: string,
  prefs: Partial<{
    allNotifications: boolean;
    likeNotifications: boolean;
    communityNotifications: boolean;
    emailNotifications: boolean;
    pushNotifications: boolean;
    mentionNotifications: boolean;
    followNotifications: boolean;
    dmNotifications: boolean;
    commentNotifications: boolean;
    privateProfile: boolean;
    showOnlineStatus: boolean;
    searchable: boolean;
    dmPermission: "everyone" | "followers" | "nobody";
  }>
) {
  const client = requireClient();
  const row: Record<string, unknown> = { user_id: userId };
  if (prefs.allNotifications !== undefined)
    row.all_notifications = prefs.allNotifications;
  if (prefs.likeNotifications !== undefined)
    row.like_notifications = prefs.likeNotifications;
  if (prefs.communityNotifications !== undefined)
    row.community_notifications = prefs.communityNotifications;
  if (prefs.emailNotifications !== undefined)
    row.email_notifications = prefs.emailNotifications;
  if (prefs.pushNotifications !== undefined)
    row.push_notifications = prefs.pushNotifications;
  if (prefs.mentionNotifications !== undefined)
    row.mention_notifications = prefs.mentionNotifications;
  if (prefs.followNotifications !== undefined)
    row.follow_notifications = prefs.followNotifications;
  if (prefs.dmNotifications !== undefined)
    row.dm_notifications = prefs.dmNotifications;
  if (prefs.commentNotifications !== undefined)
    row.comment_notifications = prefs.commentNotifications;
  if (prefs.privateProfile !== undefined)
    row.private_profile = prefs.privateProfile;
  if (prefs.showOnlineStatus !== undefined)
    row.show_online_status = prefs.showOnlineStatus;
  if (prefs.searchable !== undefined) row.searchable = prefs.searchable;
  if (prefs.dmPermission !== undefined) row.dm_permission = prefs.dmPermission;

  const { error } = await client
    .from("user_settings")
    .upsert(row as { user_id: string }, { onConflict: "user_id" });
  if (error) throw error;
  return sbGetPreferences(userId);
}

// ---------- postrama_in security & RPC helpers ----------
// Notifications are ALWAYS generated by database triggers/RPCs — never via
// direct client `.from("notifications").insert(...)` calls.

/**
 * Fetches unread direct message count via protected server RPC so private
 * message payloads/receipts are never exposed to the client.
 */
export async function sbGetUnreadMessageCount(
  userId: string
): Promise<number> {
  const client = requireClient();
  const { data, error } = await (client as unknown as {
    rpc: (
      fn: string,
      args: { _user_id: string }
    ) => Promise<{ data: number | null; error: Error | null }>;
  }).rpc("get_unread_message_count", { _user_id: userId });
  if (error) throw error;
  return typeof data === "number" ? data : 0;
}

/**
 * Marks messages in a conversation as read via protected server RPC
 * (prevents arbitrary client updates to message read receipts).
 */
export async function sbMarkConversationRead(
  conversationId: string,
  readerId: string
): Promise<void> {
  const client = requireClient();
  const { error } = await (client as unknown as {
    rpc: (
      fn: string,
      args: { _conversation_id: string; _reader_id: string }
    ) => Promise<{ error: Error | null }>;
  }).rpc("mark_conversation_read", {
    _conversation_id: conversationId,
    _reader_id: readerId,
  });
  if (error) throw error;
}
