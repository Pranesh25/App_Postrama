import React, { useEffect, useState } from "react";
import { Alert, Image, Platform, Pressable, Share, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import {
  Flag,
  Ghost,
  Heart,
  Languages,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Play,
  Share2,
  Trash2,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { EarlyAdopterBadge, TrendingBadge, VerifiedTick } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { RichText } from "@/components/shared/RichText";
import { Poll } from "@/components/feed/Poll";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import {
  deletePost,
  isCommunityBanned,
  togglePostLike,
} from "@/lib/data/postRepository";
import type { PostItem } from "@/lib/data/types";
import { getAppUrl } from "@/lib/utils/appUrl";
import {
  formatRelativeTime,
  formatViewCount,
  isEarlyAdopter,
  isPostTrending,
} from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

interface PostCardProps {
  post: PostItem;
  currentUserId: string;
  onDeleted?: () => void;
  onCommentPress?: () => void;
  onTagOrMentionPress?: (label: string) => void;
  onAuthorPress?: (username: string) => void;
  onCardPress?: () => void;
}

/**
 * Ported 1-to-1 from twttr-clone-central/src/components/feed/PostCard.tsx
 * (core social detail card, without web Radix menus, TipDrawer, or LiveKit).
 */
export function PostCard({
  post,
  currentUserId,
  onDeleted,
  onCommentPress,
  onTagOrMentionPress,
  onAuthorPress,
  onCardPress,
}: PostCardProps) {
  const queryClient = useQueryClient();
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isBannedComm, setIsBannedComm] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [liking, setLiking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [mediaAspect, setMediaAspect] = useState<number | null>(null);
  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null);
  const [optimisticLikesCount, setOptimisticLikesCount] = useState<number | null>(null);

  const serverLikesCount = post.likes?.length ?? 0;
  const serverIsLiked = post.likes?.some((l) => l.user_id === currentUserId) ?? false;
  const likesCount = optimisticLikesCount ?? serverLikesCount;
  const commentsCount = post.comments?.length ?? 0;
  const sharesCount = post.shares?.length ?? 0;
  const viewCount = post.view_count ?? 0;
  const isLiked = optimisticLiked ?? serverIsLiked;
  const isOwner = post.user_id === currentUserId;
  const isLocked = post.is_locked === true && !isOwner;
  const isTrending = isPostTrending(
    likesCount,
    commentsCount,
    sharesCount,
    post.created_at
  );

  useEffect(() => {
    let active = true;
    if (!post.community_id) {
      setIsBannedComm(false);
      return;
    }
    isCommunityBanned(post.community_id).then((banned) => {
      if (active) setIsBannedComm(banned);
    });
    return () => {
      active = false;
    };
  }, [post.community_id]);

  // Sync optimistic like state when server props refresh
  useEffect(() => {
    setOptimisticLiked(null);
    setOptimisticLikesCount(null);
  }, [post.id, serverIsLiked, serverLikesCount]);

  const handleLike = async () => {
    if (!currentUserId || liking) return;
    const prevLiked = isLiked;
    const prevCount = likesCount;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    // Instant 0ms optimistic UI update
    setOptimisticLiked(nextLiked);
    setOptimisticLikesCount(nextCount);
    setLiking(true);

    try {
      await togglePostLike(
        {
          ...post,
          likes: prevLiked
            ? [...(post.likes ?? []).filter((l) => l.user_id !== currentUserId), { id: "opt", user_id: currentUserId }]
            : (post.likes ?? []).filter((l) => l.user_id !== currentUserId),
        },
        currentUserId
      );
      void queryClient.invalidateQueries({ queryKey: ["post", post.id] });
      void queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
    } catch (err) {
      // Roll back if DB write fails
      setOptimisticLiked(prevLiked);
      setOptimisticLikesCount(prevCount);
      const msg = err instanceof Error ? err.message : "Try again";
      if (Platform.OS === "web") window.alert(`Failed to update like: ${msg}`);
      else Alert.alert("Failed to update like", msg);
    } finally {
      setLiking(false);
    }
  };

  const handleShare = () => {
    if (isBannedComm) {
      Alert.alert(
        "Sharing disabled",
        "Sharing is disabled for posts from banned communities."
      );
      return;
    }
    setShareOpen(true);
  };

  const executeDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setShowActions(false);
    try {
      await deletePost(post.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["pilot-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["post", post.id] }),
        queryClient.invalidateQueries({ queryKey: ["profile-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["video-hub-posts"] }),
      ]);
      onDeleted?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not delete post.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Delete failed", msg);
    } finally {
      setDeleting(false);
    }
  };

  const handleDelete = () => {
    if (Platform.OS === "web") {
      if (window.confirm("Delete post? This action cannot be undone.")) {
        void executeDelete();
      }
      return;
    }
    Alert.alert("Delete post?", "This action cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void executeDelete();
        },
      },
    ]);
  };

  const handleReport = async () => {
    setShowActions(false);
    if (!currentUserId) return;
    const reason =
      Platform.OS === "web"
        ? window.prompt("Why are you reporting this post?") || "Reported post"
        : "Reported post";
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      if (supabase) {
        await supabase.from("user_reports").insert({
          reporter_id: currentUserId,
          reported_user_id: post.user_id,
          post_id: post.id,
          reason: reason.trim().slice(0, 500) || "Reported post",
        });
      }
    } catch {
      // Non-blocking feedback below
    }
    const msg = "Thanks — this report has been sent to Postrama admins for review.";
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("Reported", msg);
  };

  const handleTranslate = async () => {
    if (translatedText) {
      setTranslatedText(null);
      return;
    }
    if (!post.content?.trim()) return;
    setIsTranslating(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      if (!supabase) return;
      const { data, error } = await supabase.functions.invoke("translate-message", {
        body: { text: post.content, targetLang: "en" },
      });
      if (!error && data?.translatedText) {
        setTranslatedText(String(data.translatedText));
      }
    } catch {
      // Keep original text on failure
    } finally {
      setIsTranslating(false);
    }
  };

  const mediaUrl = Array.isArray(post.media_urls) ? post.media_urls[0] : null;
  const isVideo =
    !!mediaUrl &&
    (post.media_type === "video" || /\.(mp4|webm|ogg|mov)(\?|$)/i.test(mediaUrl));

  useEffect(() => {
    if (!mediaUrl || isVideo || Platform.OS === "web") {
      setMediaAspect(null);
      return;
    }
    let active = true;
    Image.getSize(
      mediaUrl,
      (w, h) => {
        if (active && w > 0 && h > 0) setMediaAspect(w / h);
      },
      () => {
        if (active) setMediaAspect(null);
      }
    );
    return () => {
      active = false;
    };
  }, [mediaUrl, isVideo]);

  return (
    <View
      className="border-b border-border dark:border-border-dark bg-background dark:bg-background-dark px-4 py-3.5"
      style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
    >
      {/* Left Column: Avatar pinned on extreme left (X-style) */}
      <Pressable
        onPress={() => {
          if (post.public_profiles?.username && onAuthorPress) {
            onAuthorPress(post.public_profiles.username);
          }
        }}
        className="active:opacity-80"
        style={{ width: 40, flexShrink: 0, paddingTop: 2 }}
      >
        <Avatar
          sizePx={40}
          src={post.public_profiles?.avatar_url}
          fallback={
            post.public_profiles?.display_name ||
            post.public_profiles?.username
          }
        />
      </Pressable>

      {/* Right Column: Header, text, fitted media, poll, actions */}
      <View style={{ flex: 1, minWidth: 0 }}>
        {/* Compact single-line Author Row */}
        <View className="flex-row items-center justify-between gap-2">
          <Pressable
            onPress={() => {
              if (post.public_profiles?.username && onAuthorPress) {
                onAuthorPress(post.public_profiles.username);
              }
            }}
            className="flex-1 flex-row flex-wrap items-center gap-x-1.5 gap-y-0.5 active:opacity-80"
          >
            <Text className="text-[15px] font-bold text-foreground dark:text-foreground-dark">
              {post.public_profiles?.display_name || "Postrama Member"}
            </Text>
            {post.public_profiles?.is_verified ? <VerifiedTick /> : null}
            {isEarlyAdopter(post.public_profiles?.created_at) ? (
              <EarlyAdopterBadge />
            ) : null}
            {isTrending ? <TrendingBadge /> : null}
            <Text className="text-[13px] text-muted-foreground dark:text-muted-foreground-dark">
              @{post.public_profiles?.username || "member"} ·{" "}
              {formatRelativeTime(post.created_at)}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowActions((v) => !v)}
            className="h-7 w-7 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
            accessibilityLabel="Post options"
          >
            <MoreHorizontal size={17} color="#94a3b8" />
          </Pressable>
        </View>

        {showActions && (
          <View className="mt-1.5 flex-row items-center justify-end gap-2">
            {isOwner ? (
              <Button variant="destructive" size="sm" onPress={handleDelete}>
                <Trash2 size={14} color="#ffffff" />
                <Text className="text-xs font-semibold text-white">Delete</Text>
              </Button>
            ) : (
              <Button variant="outline" size="sm" onPress={handleReport}>
                <Flag size={14} color="#ef4444" />
                <Text className="text-xs font-medium text-foreground dark:text-foreground-dark">
                  Report
                </Text>
              </Button>
            )}
          </View>
        )}

        {/* Optional Title */}
        {post.title ? (
          <Pressable onPress={onCardPress} disabled={!onCardPress}>
            <Text className="mt-1 text-[16px] font-bold text-foreground dark:text-foreground-dark">
              {post.title}
            </Text>
          </Pressable>
        ) : null}

        {/* Content / Locked Post Gate */}
        <Pressable onPress={onCardPress} disabled={!onCardPress} className="mt-1">
          {isLocked ? (
            <View className="rounded-2xl border border-featured-border bg-featured-bg p-4 gap-2">
              <View className="flex-row items-center gap-2">
                <Lock size={16} color="#c8a34b" />
                <Text className="text-sm font-semibold text-featured-gold">
                  Premium Post · {post.unlock_price ?? 0} credits
                </Text>
              </View>
              {post.preview_text ? (
                <Text className="text-sm text-featured-fg leading-5">
                  {post.preview_text}
                </Text>
              ) : (
                <Text className="text-sm text-featured-fg/80">
                  Unlock this post to view the full content.
                </Text>
              )}
              <Button
                size="sm"
                className="mt-1 self-start bg-featured-gold"
                onPress={() =>
                  Alert.alert(
                    "Unlock in Phase 5",
                    "Monetization unlocks open in an in-app browser in the monetization phase."
                  )
                }
              >
                <Text className="text-xs font-bold text-black">
                  Unlock ({post.unlock_price ?? 0} credits)
                </Text>
              </Button>
            </View>
          ) : (
            <>
              {post.content ? (
                <RichText
                  text={translatedText ?? post.content}
                  onHashtagPress={(tag) => onTagOrMentionPress?.(`#${tag}`)}
                  onMentionPress={(u) => onTagOrMentionPress?.(`@${u}`)}
                />
              ) : null}

              {/* X-style Filled Media Card — hugs natural aspect ratio, zero black sidebars */}
              {mediaUrl ? (
                isVideo ? (
                  Platform.OS === "web" ? (
                    <View
                      style={{
                        marginTop: 10,
                        alignSelf: "flex-start",
                        maxWidth: "100%",
                      }}
                    >
                      {React.createElement("video", {
                        src: mediaUrl,
                        controls: true,
                        playsInline: true,
                        preload: "metadata",
                        poster: post.thumbnail_url ?? undefined,
                        style: {
                          display: "block",
                          maxWidth: "100%",
                          width: "auto",
                          height: "auto",
                          maxHeight: 510,
                          borderRadius: 16,
                          border: "1px solid #2e2c2a",
                          backgroundColor: "#0a0a0b",
                        },
                      })}
                    </View>
                  ) : (
                    <Pressable
                      onPress={() =>
                        Alert.alert(
                          "Video playback",
                          "Native video player (expo-video) is scheduled for the Clips/Media phase."
                        )
                      }
                      className="mt-2.5 aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-black border border-border dark:border-border-dark"
                    >
                      {post.thumbnail_url ? (
                        <Image
                          source={{ uri: post.thumbnail_url }}
                          className="h-full w-full"
                          resizeMode="cover"
                        />
                      ) : null}
                      <View className="absolute h-14 w-14 items-center justify-center rounded-full bg-black/65">
                        <Play size={26} color="#ffffff" fill="#ffffff" />
                      </View>
                    </Pressable>
                  )
                ) : Platform.OS === "web" ? (
                  <View
                    style={{
                      marginTop: 10,
                      alignSelf: "flex-start",
                      maxWidth: "100%",
                    }}
                  >
                    {React.createElement("img", {
                      src: mediaUrl,
                      alt: post.title || "Post media",
                      loading: "lazy",
                      style: {
                        display: "block",
                        maxWidth: "100%",
                        width: "auto",
                        height: "auto",
                        maxHeight: 510,
                        borderRadius: 16,
                        border: "1px solid #2e2c2a",
                        backgroundColor: "#0a0a0b",
                      },
                    })}
                  </View>
                ) : (
                  <View
                    style={{
                      marginTop: 10,
                      alignSelf: "flex-start",
                      maxWidth: "100%",
                      overflow: "hidden",
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#0a0a0b",
                    }}
                  >
                    <Image
                      source={{ uri: mediaUrl }}
                      style={{
                        width: "100%",
                        aspectRatio: mediaAspect ?? 4 / 3,
                        maxHeight: 510,
                      }}
                      resizeMode="cover"
                    />
                  </View>
                )
              ) : null}

              {/* Poll */}
              {post.is_poll && (post.poll_options?.length ?? 0) >= 2 ? (
                <Poll
                  postId={post.id}
                  options={post.poll_options ?? []}
                  votes={post.poll_votes ?? {}}
                  currentUserId={currentUserId}
                />
              ) : null}
            </>
          )}
        </Pressable>

        {/* Translate toggle */}
        {!isLocked && post.content ? (
          <Pressable
            onPress={handleTranslate}
            disabled={isTranslating}
            className="mt-2.5 flex-row items-center gap-1.5 self-start active:opacity-70"
          >
            <Languages size={14} color="#64748b" />
            <Text className="text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
              {isTranslating
                ? "Translating..."
                : translatedText
                  ? "Show original"
                  : "Translate"}
            </Text>
          </Pressable>
        ) : null}

        {/* Action Bar aligned under text column */}
        <View className="mt-3 flex-row items-center justify-between pr-2">
          <View className="flex-row items-center gap-6">
            <Pressable
              onPress={handleLike}
              disabled={liking}
              className="flex-row items-center gap-1.5 active:opacity-70"
            >
              <Heart
                size={18}
                color={isLiked ? "#a855f7" : "#64748b"}
                fill={isLiked ? "#a855f7" : "none"}
              />
              <Text
                className={cn(
                  "text-xs font-medium",
                  isLiked
                    ? "text-primary"
                    : "text-muted-foreground dark:text-muted-foreground-dark"
                )}
              >
                {likesCount}
              </Text>
            </Pressable>

            <Pressable
              onPress={onCommentPress}
              className="flex-row items-center gap-1.5 active:opacity-70"
            >
              <MessageCircle size={18} color="#64748b" />
              <Text className="text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                {commentsCount}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleShare}
              className={cn(
                "flex-row items-center gap-1.5 active:opacity-70",
                isBannedComm ? "opacity-40" : ""
              )}
            >
              <Share2 size={18} color="#64748b" />
              <Text className="text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                {sharesCount}
              </Text>
            </Pressable>
          </View>

          <View className="flex-row items-center gap-1">
            <Ghost size={15} color="#64748b" />
            <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
              {formatViewCount(viewCount)}
            </Text>
          </View>
        </View>
      </View>
      <ShareVideoModal
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        heading="Share post"
        title={post.title || post.content.slice(0, 80)}
        url={`${getAppUrl()}/post/${post.slug || post.id}`}
      />
    </View>
  );
}
