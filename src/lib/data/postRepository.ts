import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  sbCreateComment,
  sbCreatePost,
  sbDeleteComment,
  sbDeletePost,
  sbGetComments,
  sbGetCurrentUser,
  sbGetFollowingIds,
  sbGetPostById,
  sbGetPostsByHashtag,
  sbGetPostsByUserId,
  sbGetPreferences,
  sbGetProfileByUsername,
  sbGetTrendingHashtags,
  sbIsCommunityBanned,
  sbListFeedPosts,
  sbRecordPostView,
  sbSearchAll,
  sbToggleFollow,
  sbToggleLike,
  sbUpdateComment,
  sbUpdatePreferences,
  sbUpdateProfile,
  sbVotePoll,
} from "./supabaseAdapter";
import {
  PrivateCommunityError,
  type CommentItem,
  type CreateCommentInput,
  type CreatePostInput,
  type CurrentUserContext,
  type DataResult,
  type HashtagSummary,
  type PostItem,
  type PublicProfile,
  type UserPreferences,
} from "./types";
import type { SocialLinks } from "@/lib/utils/linkValidation";

export type ConnectionState = "connected" | "error" | "unconfigured";

export interface DataAdapterStatus {
  state: ConnectionState;
  lastError: string | null;
}

let currentStatus: DataAdapterStatus = {
  state: isSupabaseConfigured ? "connected" : "unconfigured",
  lastError: isSupabaseConfigured
    ? null
    : "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY",
};

const listeners = new Set<(status: DataAdapterStatus) => void>();

export function getDataAdapterStatus(): DataAdapterStatus {
  return currentStatus;
}

export function subscribeDataAdapterStatus(
  listener: (status: DataAdapterStatus) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function reportConnectionResult(
  state: ConnectionState,
  lastError?: string
): void {
  const next: DataAdapterStatus = {
    state,
    lastError: state === "connected" ? null : (lastError ?? "Backend unreachable"),
  };
  if (
    next.state !== currentStatus.state ||
    next.lastError !== currentStatus.lastError
  ) {
    currentStatus = next;
    listeners.forEach((fn) => fn(currentStatus));
  }
}

export function shouldUseSupabase(): boolean {
  return isSupabaseConfigured;
}

export function isLiveWriteEnabled(): boolean {
  return isSupabaseConfigured;
}

function getReason(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Could not reach Postrama backend";
}

async function runLive<T>(fn: () => Promise<T>): Promise<T> {
  try {
    const result = await fn();
    reportConnectionResult("connected");
    return result;
  } catch (err) {
    if (!(err instanceof PrivateCommunityError)) {
      reportConnectionResult("error", getReason(err));
    }
    throw err;
  }
}

export async function getCurrentUser(): Promise<DataResult<CurrentUserContext>> {
  const data = await runLive(() => sbGetCurrentUser());
  return { data, source: "supabase" };
}

export async function listPilotPosts(
  _viewerId: string | null = null
): Promise<DataResult<PostItem[]>> {
  const data = await runLive(() => sbListFeedPosts());
  return { data, source: "supabase" };
}

export async function fetchTrendingHashtags(): Promise<
  DataResult<HashtagSummary[]>
> {
  const data = await runLive(() => sbGetTrendingHashtags());
  return { data, source: "supabase" };
}

export async function fetchPostsByHashtag(
  tag: string,
  _viewerId: string | null
): Promise<DataResult<PostItem[]>> {
  const data = await runLive(() => sbGetPostsByHashtag(tag));
  return { data, source: "supabase" };
}

export async function searchPostrama(
  query: string,
  _viewerId: string | null
): Promise<
  DataResult<{
    users: PublicProfile[];
    posts: PostItem[];
    hashtags: HashtagSummary[];
  }>
> {
  const data = await runLive(() => sbSearchAll(query));
  return { data, source: "supabase" };
}

export async function fetchProfileByUsername(
  username: string,
  viewerId: string | null
): Promise<DataResult<PublicProfile | null>> {
  const data = await runLive(() => sbGetProfileByUsername(username, viewerId));
  return { data, source: "supabase" };
}

export async function fetchPostsByUserId(
  userId: string,
  _viewerId: string | null
): Promise<DataResult<PostItem[]>> {
  const data = await runLive(() => sbGetPostsByUserId(userId));
  return { data, source: "supabase" };
}

export async function fetchFollowingIds(
  viewerId: string | null = null
): Promise<string[]> {
  if (!viewerId) return [];
  return runLive(() => sbGetFollowingIds(viewerId));
}

export async function toggleFollowUser(
  targetUserId: string,
  viewerId: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  if (!viewerId) throw new Error("Sign in to follow creators.");
  return runLive(() =>
    sbToggleFollow(targetUserId, viewerId, currentlyFollowing)
  );
}

export async function updateUserProfile(
  userId: string,
  updates: {
    display_name?: string;
    username?: string;
    bio?: string;
    location?: string;
    social_links?: SocialLinks;
  }
): Promise<PublicProfile | null> {
  await runLive(() =>
    sbUpdateProfile(userId, {
      display_name: updates.display_name,
      username: updates.username,
      bio: updates.bio,
      location: updates.location,
    })
  );
  if (updates.username) {
    return sbGetProfileByUsername(updates.username, userId);
  }
  return null;
}

export async function scheduleAccountDeletion(userId: string): Promise<string> {
  const target = new Date();
  target.setMonth(target.getMonth() + 4);
  const iso = target.toISOString();
  await runLive(() =>
    sbUpdateProfile(userId, { deletion_scheduled_at: iso })
  );
  return iso;
}

export async function cancelAccountDeletion(userId: string): Promise<void> {
  await runLive(() =>
    sbUpdateProfile(userId, { deletion_scheduled_at: null })
  );
}

export async function fetchUserPreferences(
  userId: string | null = null
): Promise<UserPreferences> {
  if (!userId) {
    return {
      allNotifications: true,
      likeNotifications: true,
      communityNotifications: true,
      emailNotifications: true,
      pushNotifications: true,
      mentionNotifications: true,
      followNotifications: true,
      dmNotifications: true,
      commentNotifications: true,
      privateProfile: false,
      showOnlineStatus: true,
      searchable: true,
      dmPermission: "everyone",
    };
  }
  return runLive(() => sbGetPreferences(userId));
}

export async function saveUserPreferences(
  userId: string,
  prefs: Partial<UserPreferences>
): Promise<UserPreferences> {
  return runLive(() => sbUpdatePreferences(userId, prefs));
}

export async function fetchPostById(
  postId: string,
  currentUserId: string | null
): Promise<DataResult<PostItem | null>> {
  const data = await runLive(() => sbGetPostById(postId, currentUserId));
  return { data, source: "supabase" };
}

export async function fetchComments(
  postId: string
): Promise<DataResult<CommentItem[]>> {
  const data = await runLive(() => sbGetComments(postId));
  return { data, source: "supabase" };
}

export async function createPost(
  input: CreatePostInput
): Promise<DataResult<PostItem>> {
  const data = await runLive(() => sbCreatePost(input));
  return { data, source: "supabase" };
}

export async function togglePostLike(
  post: PostItem,
  userId: string
): Promise<DataResult<void>> {
  const currentlyLiked = post.likes.some((l) => l.user_id === userId);
  await runLive(() =>
    sbToggleLike(post.id, userId, currentlyLiked, post.user_id)
  );
  return { data: undefined, source: "supabase" };
}

export async function voteOnPoll(
  postId: string,
  currentVotes: Record<string, string[]>,
  optionIndex: number,
  userId: string
): Promise<DataResult<void>> {
  await runLive(() => sbVotePoll(postId, currentVotes, optionIndex, userId));
  return { data: undefined, source: "supabase" };
}

export async function createComment(
  input: CreateCommentInput
): Promise<DataResult<{ id: string }>> {
  const created = await runLive(() => sbCreateComment(input));
  return { data: created, source: "supabase" };
}

export async function updateComment(
  commentId: string,
  content: string
): Promise<DataResult<void>> {
  await runLive(() => sbUpdateComment(commentId, content));
  return { data: undefined, source: "supabase" };
}

export async function deleteComment(
  commentId: string,
  _postId: string
): Promise<DataResult<void>> {
  await runLive(() => sbDeleteComment(commentId));
  return { data: undefined, source: "supabase" };
}

export async function deletePost(postId: string): Promise<DataResult<void>> {
  await runLive(() => sbDeletePost(postId));
  return { data: undefined, source: "supabase" };
}

export async function isCommunityBanned(
  communityId: string | null | undefined
): Promise<boolean> {
  if (!communityId) return false;
  return runLive(() => sbIsCommunityBanned(communityId));
}

export async function recordPostView(
  postId: string,
  userId: string | null
): Promise<void> {
  if (!userId || !isSupabaseConfigured) return;
  try {
    await sbRecordPostView(postId, userId);
  } catch {
    // Non-critical telemetry.
  }
}
