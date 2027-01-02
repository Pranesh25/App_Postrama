import type { SubscriptionTier } from "@/lib/utils/tierLimits";
import type { SocialLinks } from "@/lib/utils/linkValidation";

export interface PublicProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
  is_verified?: boolean | null;
  bio?: string | null;
  hero_video_url?: string | null;
  hero_image_url?: string | null;
  location?: string | null;
  username_changed_at?: string | null;
  deletion_scheduled_at?: string | null;
  social_links?: SocialLinks | null;
  followers_count?: number;
  following_count?: number;
  is_following?: boolean;
}

export interface HashtagSummary {
  id: string;
  tag: string;
  usage_count: number;
}

export interface UserPreferences {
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
}

export interface EngagementRef {
  id: string;
  user_id: string;
}

export interface PostItem {
  id: string;
  slug?: string | null;
  user_id: string;
  title?: string | null;
  content: string;
  created_at: string;
  media_urls?: string[] | null;
  media_type?: "image" | "video" | "audio" | string | null;
  thumbnail_url?: string | null;
  community_id?: string | null;
  is_poll?: boolean | null;
  poll_options?: string[] | null;
  poll_votes?: Record<string, string[]> | null;
  is_locked?: boolean | null;
  unlock_price?: number | null;
  preview_text?: string | null;
  subscribers_only?: boolean | null;
  flagged?: boolean | null;
  flagged_reason?: string | null;
  view_count?: number | null;
  public_profiles?: PublicProfile | null;
  likes: EngagementRef[];
  comments: EngagementRef[];
  shares: EngagementRef[];
}

export interface CommentItem {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  parent_id?: string | null;
  media_url?: string | null;
  media_type?: "gif" | "sticker" | string | null;
  created_at: string;
  updated_at?: string | null;
  edited_at?: string | null;
  public_profiles?: PublicProfile | null;
}

export interface CommunityRef {
  id: string;
  slug?: string | null;
  visibility: "public" | "private" | string;
  created_by: string;
  name?: string;
  description?: string | null;
  tags?: string[];
  member_count?: number;
  is_member?: boolean;
  is_banned?: boolean | null;
  rules?: string[];
  created_at?: string;
}

export interface CommunityMemberItem {
  id: string;
  community_id: string;
  user_id: string;
  joined_at: string;
  role?: "creator" | "member";
  profile: PublicProfile;
}

export interface DirectMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
  message_type?: string;
  media_url?: string | null;
  reply_to_id?: string | null;
  edited_at?: string | null;
  reactions?: Record<string, string[]>;
}

export interface ConversationSummary {
  id: string;
  other_user: PublicProfile;
  last_message: string;
  last_message_at: string;
  unread_count: number;
  is_online?: boolean;
  is_group?: boolean;
  title?: string | null;
  member_count?: number;
}

export interface CreatePostInput {
  userId: string;
  content: string;
  title?: string | null;
  communityId?: string | null;
  isPoll?: boolean;
  pollOptions?: string[];
  mediaUrls?: string[] | null;
  mediaType?: "image" | "video" | "audio" | null;
  thumbnailUrl?: string | null;
  isClip?: boolean;
  isLocked?: boolean;
  unlockPrice?: number | null;
  previewText?: string | null;
}

export interface CreateCommentInput {
  postId: string;
  userId: string;
  content: string;
  parentId?: string | null;
}

export interface CurrentUserContext {
  id: string | null;
  profile: PublicProfile | null;
  tier: SubscriptionTier;
  postingBannedUntil?: string | null;
}

export type DataSourceMode = "supabase";

export interface DataResult<T> {
  data: T;
  source: DataSourceMode;
}

export interface PrivateCommunityAccessError {
  code: "PRIVATE_COMMUNITY";
  preview: { id: string; title: string; created_at: string };
}

export class PrivateCommunityError extends Error {
  readonly code = "PRIVATE_COMMUNITY" as const;
  readonly preview: { id: string; title: string; created_at: string };

  constructor(preview: { id: string; title: string; created_at: string }) {
    super("PRIVATE_COMMUNITY");
    this.name = "PrivateCommunityError";
    this.preview = preview;
  }
}
