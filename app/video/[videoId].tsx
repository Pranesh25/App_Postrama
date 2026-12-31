import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  Heart,
  Share2,
  Trash2,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { AutoPreviewVideo } from "@/components/video/AutoPreviewVideo";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import { VideoBottomNav } from "@/components/video/VideoBottomNav";
import { supabase } from "@/integrations/supabase/client";
import {
  createComment,
  deleteComment,
  fetchComments,
  fetchPostById,
  toggleFollowUser,
  togglePostLike,
} from "@/lib/data/postRepository";
import { sendWatchHeartbeat, trackPlaybackView } from "@/lib/data/videoAnalytics";
import type { CommentItem } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime, formatViewCount } from "@/lib/utils/postMetrics";

type RelatedVideoRow = {
  id: string;
  title: string | null;
  content: string;
  media_urls: string[] | null;
  thumbnail_url: string | null;
  view_count: number;
  created_at: string;
  author_username: string;
};

/**
 * Dedicated YouTube-style Video Watch page (/video/[videoId]):
 * 1. 16:9 Player on top
 * 2. Title
 * 3. Creator row (avatar, @handle, "Follow to get notified...", Follow, Like, Share)
 * 4. Eye-icon views + expandable description & hashtags
 * 5. Other videos (up to 15 with Show more)
 * 6. Threaded comments & replies at the bottom
 */
export default function VideoWatchScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const { width } = useWindowDimensions();
  const isWide = width >= 640;

  const [descExpanded, setDescExpanded] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [isFollowingAuthor, setIsFollowingAuthor] = useState(false);
  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null);
  const [optimisticLikeCount, setOptimisticLikeCount] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [visibleRelatedCount, setVisibleRelatedCount] = useState(6);

  // Threaded comments state
  const [newComment, setNewComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [postingReply, setPostingReply] = useState(false);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});

  const { data: postRes, isLoading } = useQuery({
    queryKey: ["video-watch", videoId, currentUserId],
    queryFn: () => fetchPostById(videoId!, currentUserId || null),
    enabled: Boolean(videoId),
  });

  const video = postRes?.data ?? null;
  const authorId = video?.user_id ?? "";
  const authorUsername = video?.public_profiles?.username ?? "member";
  const authorAvatar = video?.public_profiles?.avatar_url ?? null;
  const isOwnVideo = Boolean(currentUserId && authorId === currentUserId);
  const serverLiked = video?.likes?.some((l) => l.user_id === currentUserId) ?? false;
  const serverLikesCount = video?.likes?.length ?? 0;
  const isLiked = optimisticLiked !== null ? optimisticLiked : serverLiked;
  const likesCount =
    optimisticLikeCount !== null ? optimisticLikeCount : serverLikesCount;
  const mediaUrl = Array.isArray(video?.media_urls) ? video.media_urls[0] : null;

  useEffect(() => {
    setOptimisticLiked(null);
    setOptimisticLikeCount(null);
  }, [videoId, serverLiked, serverLikesCount]);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = video?.title
        ? `${video.title} — Postrama`
        : "Watch — Postrama";
    }
  }, [video?.title]);

  // Real playback-based view counting + 15s watch-time & retention heartbeat
  const watchRef = useRef({
    viewCounted: false,
    viewInFlight: false,
    accumulatedWatched: 0,
    pendingHeartbeatDelta: 0,
    lastTimeSec: 0,
    durationSec: 0,
    lastHeartbeatAt: 0,
  });

  const flushHeartbeat = useCallback(
    (currentSec?: number, durationSec?: number) => {
      if (!videoId) return;
      const st = watchRef.current;
      const delta = st.pendingHeartbeatDelta;
      const curr = currentSec ?? st.lastTimeSec;
      const dur = durationSec ?? st.durationSec;
      if (delta < 0.5) return;
      st.pendingHeartbeatDelta = 0;
      st.lastHeartbeatAt = Date.now();
      void sendWatchHeartbeat({
        postId: videoId,
        userId: currentUserId || null,
        watchedDelta: delta,
        currentSecond: curr,
        durationSeconds: dur,
      });
    },
    [videoId, currentUserId]
  );

  // Reset tracking when navigating between videos & flush on unmount/unload
  useEffect(() => {
    watchRef.current = {
      viewCounted: false,
      viewInFlight: false,
      accumulatedWatched: 0,
      pendingHeartbeatDelta: 0,
      lastTimeSec: 0,
      durationSec: 0,
      lastHeartbeatAt: Date.now(),
    };

    const handleBeforeUnload = () => flushHeartbeat();
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("beforeunload", handleBeforeUnload);
    }
    return () => {
      flushHeartbeat();
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("beforeunload", handleBeforeUnload);
      }
    };
  }, [videoId, flushHeartbeat]);

  const handleVideoTimeUpdate = (el: HTMLVideoElement) => {
    if (!videoId || !el) return;
    const st = watchRef.current;
    const nowSec = Number.isFinite(el.currentTime) ? el.currentTime : 0;
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
    st.durationSec = dur;

    const delta = nowSec - st.lastTimeSec;
    st.lastTimeSec = nowSec;
    // Count only normal forward playback deltas (ignore seeks > 2.5s)
    if (delta > 0 && delta <= 2.5) {
      st.accumulatedWatched += delta;
      st.pendingHeartbeatDelta += delta;
    }

    // Count 1 real view after >= 3s (or 30% of shorter videos under 10s)
    const threshold = dur > 0 ? Math.min(3, dur * 0.3) : 3;
    if (!st.viewCounted && !st.viewInFlight && st.accumulatedWatched >= threshold) {
      st.viewInFlight = true;
      void trackPlaybackView(videoId, currentUserId || null).then((didIncrement) => {
        st.viewCounted = true;
        st.viewInFlight = false;
        if (didIncrement) {
          void queryClient.invalidateQueries({ queryKey: ["video-watch", videoId] });
        }
      });
    }

    // Send watch-time & retention heartbeat every 15 seconds
    if (Date.now() - st.lastHeartbeatAt >= 15000 && st.pendingHeartbeatDelta >= 1) {
      flushHeartbeat(nowSec, dur);
    }
  };

  // Check if viewer already follows this creator
  useEffect(() => {
    if (!supabase || !currentUserId || !authorId || isOwnVideo) return;
    let active = true;
    void supabase
      .from("follows")
      .select("id")
      .eq("follower_id", currentUserId)
      .eq("following_id", authorId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setIsFollowingAuthor(Boolean(data));
      });
    return () => {
      active = false;
    };
  }, [currentUserId, authorId, isOwnVideo]);

  // Fetch related videos (up to 15)
  const { data: relatedVideos = [] } = useQuery({
    queryKey: ["video-related", videoId],
    queryFn: async (): Promise<RelatedVideoRow[]> => {
      if (!supabase || !videoId) return [];
      const { data, error } = await supabase
        .from("posts")
        .select("id, user_id, title, content, media_urls, thumbnail_url, view_count, created_at")
        .eq("media_type", "video")
        .neq("id", videoId)
        .is("community_id", null)
        .order("created_at", { ascending: false })
        .limit(15);
      if (error || !data || data.length === 0) return [];

      const userIds = Array.from(new Set(data.map((r) => r.user_id).filter(Boolean)));
      const profMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from("public_profiles")
          .select("id, username")
          .in("id", userIds);
        (profs ?? []).forEach((p) => {
          if (p.id && p.username) profMap.set(p.id, p.username);
        });
      }

      return data.map((row) => ({
        id: row.id,
        title: row.title ?? null,
        content: row.content ?? "",
        media_urls: Array.isArray(row.media_urls) ? (row.media_urls as string[]) : null,
        thumbnail_url: row.thumbnail_url ?? null,
        view_count: row.view_count ?? 0,
        created_at: row.created_at,
        author_username: profMap.get(row.user_id) ?? "member",
      }));
    },
    enabled: Boolean(videoId),
  });

  // Fetch comments (threaded via parent_id)
  const { data: commentsRes, isLoading: loadingComments } = useQuery({
    queryKey: ["video-comments", videoId],
    queryFn: () => fetchComments(videoId!),
    enabled: Boolean(videoId),
  });

  const allComments = commentsRes?.data ?? [];

  const { topLevelComments, repliesByParent } = useMemo(() => {
    const tops: CommentItem[] = [];
    const map: Record<string, CommentItem[]> = {};
    allComments.forEach((c) => {
      if (!c.parent_id) {
        tops.push(c);
      } else {
        if (!map[c.parent_id]) map[c.parent_id] = [];
        map[c.parent_id].push(c);
      }
    });
    return { topLevelComments: tops, repliesByParent: map };
  }, [allComments]);

  const handleFollow = async () => {
    if (!authorId) return;
    if (!isAuthenticated) {
      router.push({ pathname: "/auth", params: { next: `/video/${videoId}` } });
      return;
    }
    setFollowLoading(true);
    try {
      const next = await toggleFollowUser(authorId, currentUserId, isFollowingAuthor);
      setIsFollowingAuthor(next);
    } finally {
      setFollowLoading(false);
    }
  };

  const handleLike = () => {
    if (!video) return;
    if (!isAuthenticated) {
      router.push({ pathname: "/auth", params: { next: `/video/${videoId}` } });
      return;
    }
    const prevLiked = isLiked;
    const prevCount = likesCount;
    const nextLiked = !prevLiked;
    // Instant 0ms UI update
    setOptimisticLiked(nextLiked);
    setOptimisticLikeCount(Math.max(0, prevCount + (nextLiked ? 1 : -1)));

    // Sync to Supabase in the background without blocking button feel
    void togglePostLike(video, currentUserId)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ["video-watch", videoId] });
      })
      .catch(() => {
        // Revert only if the request genuinely failed
        setOptimisticLiked(prevLiked);
        setOptimisticLikeCount(prevCount);
      });
  };

  const handleShare = () => {
    setShareOpen(true);
  };

  const handlePostComment = async () => {
    if (!videoId || !newComment.trim()) return;
    if (!isAuthenticated) {
      router.push({ pathname: "/auth", params: { next: `/video/${videoId}` } });
      return;
    }
    setPostingComment(true);
    try {
      await createComment({
        postId: videoId,
        userId: currentUserId,
        content: newComment.trim(),
        parentId: null,
      });
      setNewComment("");
      await queryClient.invalidateQueries({ queryKey: ["video-comments", videoId] });
    } finally {
      setPostingComment(false);
    }
  };

  const handlePostReply = async (parentId: string) => {
    if (!videoId || !replyText.trim()) return;
    if (!isAuthenticated) {
      router.push({ pathname: "/auth", params: { next: `/video/${videoId}` } });
      return;
    }
    setPostingReply(true);
    try {
      await createComment({
        postId: videoId,
        userId: currentUserId,
        content: replyText.trim(),
        parentId,
      });
      setReplyText("");
      setReplyingToId(null);
      setExpandedThreads((prev) => ({ ...prev, [parentId]: true }));
      await queryClient.invalidateQueries({ queryKey: ["video-comments", videoId] });
    } finally {
      setPostingReply(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!videoId) return;
    await deleteComment(commentId, videoId);
    await queryClient.invalidateQueries({ queryKey: ["video-comments", videoId] });
  };

  // Extract hashtags cleanly from description text
  const hashtags = useMemo(() => {
    const text = video?.content ?? "";
    const matches = text.match(/#[a-zA-Z0-9_]+/g) ?? [];
    return Array.from(new Set(matches)).slice(0, 8);
  }, [video?.content]);

  const descriptionBody = (video?.content ?? "").replace(/#[a-zA-Z0-9_]+/g, "").trim();

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center" style={{ backgroundColor: "#000000" }}>
        <ActivityIndicator color="#fa8231" />
      </SafeAreaView>
    );
  }

  if (!video) {
    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: "#000000" }}>
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
            Video not found
          </Text>
          <Pressable
            onPress={() => router.replace("/video" as never)}
            style={{
              borderRadius: 999,
              backgroundColor: "#fa8231",
              paddingHorizontal: 18,
              paddingVertical: 9,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
              Back to Videos
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const shownRelated = relatedVideos.slice(0, visibleRelatedCount);

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          alignItems: "center",
          paddingBottom: 28,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth: 920 }}>
          {/* Minimal Back Bar */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 14,
              paddingVertical: 10,
            }}
          >
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/video" as never)
              }
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: "#131315",
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ArrowLeft size={17} color="#f5f0e6" />
            </Pressable>
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#9e9890" }}>
              Back to Videos
            </Text>
          </View>

          {/* 1. 16:9 VIDEO PLAYER RIGHT AT TOP */}
          <View
            style={{
              width: "100%",
              aspectRatio: 16 / 9,
              backgroundColor: "#000000",
              overflow: "hidden",
              borderRadius: isWide ? 18 : 0,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {mediaUrl && Platform.OS === "web" ? (
              React.createElement("video", {
                key: mediaUrl,
                src: mediaUrl,
                controls: true,
                autoPlay: true,
                playsInline: true,
                poster: video.thumbnail_url ?? undefined,
                onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) =>
                  handleVideoTimeUpdate(e.currentTarget),
                onPause: (e: React.SyntheticEvent<HTMLVideoElement>) =>
                  flushHeartbeat(e.currentTarget.currentTime, e.currentTarget.duration),
                onEnded: (e: React.SyntheticEvent<HTMLVideoElement>) =>
                  flushHeartbeat(e.currentTarget.duration || e.currentTarget.currentTime, e.currentTarget.duration),
                style: {
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  display: "block",
                  backgroundColor: "#000000",
                },
              })
            ) : null}
          </View>

          <View style={{ paddingHorizontal: 16, paddingTop: 14, gap: 14 }}>
            {/* 2. TITLE OF THE VIDEO */}
            <Text
              style={{
                fontSize: 20,
                fontWeight: "900",
                color: "#ffffff",
                lineHeight: 26,
                letterSpacing: -0.3,
              }}
            >
              {video.title || "Untitled video"}
            </Text>

            {/* 3. CREATOR ROW: Rounded Profile Photo -> @handle -> Follow | Like + Share */}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/video/channel/[username]" as never,
                      params: { username: authorUsername },
                    } as never)
                  }
                  style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}
                >
                  <Avatar
                    sizePx={42}
                    src={authorAvatar}
                    fallback={video.public_profiles?.display_name || authorUsername}
                  />
                  <View style={{ flex: 1, minWidth: 120 }}>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: "#ffffff" }}>
                      {video.public_profiles?.display_name || `@${authorUsername}`}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: "#9e9890" }} numberOfLines={1}>
                      @{authorUsername} · Follow to get notified
                    </Text>
                  </View>
                </Pressable>

                {!isOwnVideo ? (
                  <Pressable
                    onPress={() => void handleFollow()}
                    disabled={followLoading}
                    style={{
                      borderRadius: 999,
                      backgroundColor: isFollowingAuthor ? "#131315" : "#fa8231",
                      borderWidth: isFollowingAuthor ? 1.2 : 0,
                      borderColor: "#2e2c2a",
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                      {isFollowingAuthor ? "Following" : "Follow"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Pressable
                  onPress={handleLike}
                  style={({ pressed }) => [
                    {
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      borderRadius: 999,
                      backgroundColor: "#131315",
                      borderWidth: 1.2,
                      borderColor: isLiked ? "#fa8231" : "#2e2c2a",
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                    },
                    pressed && { transform: [{ scale: 0.94 }] },
                  ]}
                >
                  <Heart
                    size={15}
                    color={isLiked ? "#fa8231" : "#f5f0e6"}
                    fill={isLiked ? "#fa8231" : "none"}
                  />
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                    {likesCount}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleShare}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    backgroundColor: "#131315",
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                  }}
                >
                  <Share2 size={15} color="#f5f0e6" />
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                    Share
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* 4. VIEWS (EYE ICON) + EXPANDABLE DESCRIPTION BOX */}
            <View
              style={{
                borderRadius: 18,
                backgroundColor: "#131315",
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                padding: 14,
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Eye size={15} color="#c8a34b" />
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#f5f0e6" }}>
                  {formatViewCount(video.view_count ?? 0)} views
                </Text>
                <Text style={{ fontSize: 12, color: "#78736c" }}>·</Text>
                <Text style={{ fontSize: 12, color: "#9e9890" }}>
                  {formatRelativeTime(video.created_at)}
                </Text>
              </View>

              {descriptionBody ? (
                <Text
                  numberOfLines={descExpanded ? undefined : 3}
                  style={{ fontSize: 13.5, lineHeight: 20, color: "#d6d0c6" }}
                >
                  {descriptionBody}
                </Text>
              ) : null}

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                  {hashtags.map((tag) => (
                    <Text
                      key={tag}
                      style={{ fontSize: 12, fontWeight: "700", color: "#fa8231" }}
                    >
                      {tag}
                    </Text>
                  ))}
                </View>

                {descriptionBody.length > 100 ? (
                  <Pressable onPress={() => setDescExpanded((v) => !v)}>
                    <Text style={{ fontSize: 12, fontWeight: "800", color: "#c8a34b" }}>
                      {descExpanded ? "less" : "more"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* 5. OTHER VIDEOS (up to 15 + Show more) */}
            {relatedVideos.length > 0 ? (
              <View
                style={{
                  borderTopWidth: 1,
                  borderStyle: "dashed",
                  borderTopColor: "#262523",
                  paddingTop: 14,
                  gap: 12,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: "900", color: "#f5f0e6" }}>
                  Other videos
                </Text>

                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    justifyContent: isWide ? "space-between" : "flex-start",
                    rowGap: 16,
                  }}
                >
                  {shownRelated.map((rv) => {
                    const rvMedia = rv.media_urls?.[0] ?? null;
                    return (
                      <Pressable
                        key={rv.id}
                        onPress={() =>
                          router.push({
                            pathname: "/video/[videoId]" as never,
                            params: { videoId: rv.id },
                          } as never)
                        }
                        style={({ pressed }) => [
                          {
                            width: isWide ? "48.6%" : "100%",
                            gap: 7,
                          },
                          pressed && { opacity: 0.84 },
                        ]}
                      >
                        <AutoPreviewVideo
                          thumbnailUrl={rv.thumbnail_url}
                          videoUrl={rvMedia}
                          aspectRatio={16 / 9}
                          borderRadius={14}
                        />
                        <Text
                          numberOfLines={2}
                          style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}
                        >
                          {rv.title || rv.content.slice(0, 60) || "Untitled video"}
                        </Text>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            router.push({
                              pathname: "/video/channel/[username]" as never,
                              params: { username: rv.author_username },
                            } as never);
                          }}
                        >
                          <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                            @{rv.author_username} · {formatViewCount(rv.view_count)} views ·{" "}
                            {formatRelativeTime(rv.created_at)}
                          </Text>
                        </Pressable>
                      </Pressable>
                    );
                  })}
                </View>

                {visibleRelatedCount < relatedVideos.length ? (
                  <Pressable
                    onPress={() => setVisibleRelatedCount(15)}
                    style={{
                      width: "100%",
                      borderRadius: 999,
                      borderWidth: 1.2,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      paddingVertical: 11,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "800", color: "#fa8231" }}>
                      Show more
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {/* 6. THREADED COMMENTS & REPLIES AT THE BOTTOM */}
            <View
              style={{
                borderTopWidth: 1,
                borderStyle: "dashed",
                borderTopColor: "#262523",
                paddingTop: 16,
                gap: 14,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                {allComments.length} {allComments.length === 1 ? "Comment" : "Comments"}
              </Text>

              {/* Add top-level comment */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Avatar
                  sizePx={36}
                  src={user?.profile?.avatar_url}
                  fallback={user?.profile?.display_name || "P"}
                />
                <TextInput
                  value={newComment}
                  onChangeText={setNewComment}
                  placeholder="Add a comment..."
                  placeholderTextColor="#6e6a64"
                  style={{
                    flex: 1,
                    borderRadius: 999,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    fontSize: 13.5,
                    color: "#f5f0e6",
                  }}
                />
                <Pressable
                  onPress={() => void handlePostComment()}
                  disabled={postingComment || !newComment.trim()}
                  style={{
                    borderRadius: 999,
                    backgroundColor: newComment.trim() ? "#fa8231" : "#262523",
                    paddingHorizontal: 15,
                    paddingVertical: 9,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: "800",
                      color: newComment.trim() ? "#ffffff" : "#78736c",
                    }}
                  >
                    {postingComment ? "..." : "Post"}
                  </Text>
                </Pressable>
              </View>

              {loadingComments ? (
                <ActivityIndicator color="#fa8231" style={{ paddingVertical: 16 }} />
              ) : topLevelComments.length === 0 ? (
                <Text style={{ fontSize: 13, color: "#9e9890", paddingVertical: 8 }}>
                  No comments yet. Start the conversation!
                </Text>
              ) : (
                <View style={{ gap: 16 }}>
                  {topLevelComments.map((comment) => {
                    const replies = repliesByParent[comment.id] ?? [];
                    const isReplying = replyingToId === comment.id;
                    const isExpanded = Boolean(expandedThreads[comment.id]);
                    const isCommentOwner = Boolean(currentUserId && comment.user_id === currentUserId);

                    return (
                      <View key={comment.id} style={{ gap: 8 }}>
                        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                          <Avatar
                            sizePx={34}
                            src={comment.public_profiles?.avatar_url}
                            fallback={comment.public_profiles?.display_name || "M"}
                          />
                          <View style={{ flex: 1, gap: 3 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                              <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#f5f0e6" }}>
                                @{comment.public_profiles?.username || "member"}
                              </Text>
                              <Text style={{ fontSize: 11.5, color: "#78736c" }}>
                                {formatRelativeTime(comment.created_at)}
                              </Text>
                            </View>
                            <Text style={{ fontSize: 13.5, color: "#e8dec8", lineHeight: 19 }}>
                              {comment.content}
                            </Text>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 2 }}>
                              <Pressable
                                onPress={() => {
                                  setReplyingToId(isReplying ? null : comment.id);
                                  setReplyText("");
                                }}
                              >
                                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#9e9890" }}>
                                  Reply
                                </Text>
                              </Pressable>
                              {isCommentOwner ? (
                                <Pressable onPress={() => void handleDeleteComment(comment.id)}>
                                  <Trash2 size={12} color="#9e9890" />
                                </Pressable>
                              ) : null}
                            </View>

                            {/* Inline Reply Input */}
                            {isReplying ? (
                              <View
                                style={{
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 8,
                                  marginTop: 6,
                                }}
                              >
                                <TextInput
                                  value={replyText}
                                  onChangeText={setReplyText}
                                  placeholder={`Reply to @${comment.public_profiles?.username || "member"}...`}
                                  placeholderTextColor="#6e6a64"
                                  autoFocus
                                  style={{
                                    flex: 1,
                                    borderRadius: 999,
                                    borderWidth: 1,
                                    borderColor: "#fa8231",
                                    backgroundColor: "#0a0a0b",
                                    paddingHorizontal: 12,
                                    paddingVertical: 7,
                                    fontSize: 12.5,
                                    color: "#f5f0e6",
                                  }}
                                />
                                <Pressable
                                  onPress={() => void handlePostReply(comment.id)}
                                  disabled={postingReply || !replyText.trim()}
                                  style={{
                                    borderRadius: 999,
                                    backgroundColor: "#fa8231",
                                    paddingHorizontal: 12,
                                    paddingVertical: 7,
                                  }}
                                >
                                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#ffffff" }}>
                                    {postingReply ? "..." : "Send"}
                                  </Text>
                                </Pressable>
                              </View>
                            ) : null}

                            {/* Threaded Replies Toggle & Indented List */}
                            {replies.length > 0 ? (
                              <View style={{ marginTop: 6, gap: 8 }}>
                                <Pressable
                                  onPress={() =>
                                    setExpandedThreads((prev) => ({
                                      ...prev,
                                      [comment.id]: !isExpanded,
                                    }))
                                  }
                                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                                >
                                  {isExpanded ? (
                                    <ChevronUp size={14} color="#c8a34b" />
                                  ) : (
                                    <ChevronDown size={14} color="#c8a34b" />
                                  )}
                                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#c8a34b" }}>
                                    {isExpanded
                                      ? "Hide replies"
                                      : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
                                  </Text>
                                </Pressable>

                                {isExpanded ? (
                                  <View
                                    style={{
                                      borderLeftWidth: 2,
                                      borderLeftColor: "#2e2c2a",
                                      paddingLeft: 12,
                                      gap: 10,
                                    }}
                                  >
                                    {replies.map((reply) => (
                                      <View
                                        key={reply.id}
                                        style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}
                                      >
                                        <Avatar
                                          sizePx={28}
                                          src={reply.public_profiles?.avatar_url}
                                          fallback={reply.public_profiles?.display_name || "M"}
                                        />
                                        <View style={{ flex: 1, gap: 2 }}>
                                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                            <Text style={{ fontSize: 12, fontWeight: "800", color: "#f5f0e6" }}>
                                              @{reply.public_profiles?.username || "member"}
                                            </Text>
                                            <Text style={{ fontSize: 11, color: "#78736c" }}>
                                              {formatRelativeTime(reply.created_at)}
                                            </Text>
                                          </View>
                                          <Text style={{ fontSize: 13, color: "#d6d0c6", lineHeight: 18 }}>
                                            {reply.content}
                                          </Text>
                                        </View>
                                      </View>
                                    ))}
                                  </View>
                                ) : null}
                              </View>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <ShareVideoModal
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        title={video.title || "Watch on Postrama"}
        url={`https://postrama.com/video/${videoId}`}
      />

      <VideoBottomNav active="videos" />
    </SafeAreaView>
  );
}
