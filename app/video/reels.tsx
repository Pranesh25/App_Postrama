import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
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
  ArrowDown,
  ArrowUp,
  Bookmark,
  Clapperboard,
  Heart,
  MessageCircle,
  Play,
  Send,
  Share2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import { VideoBottomNav } from "@/components/video/VideoBottomNav";
import { supabase } from "@/integrations/supabase/client";
import { toggleFollowUser } from "@/lib/data/postRepository";
import { sbGetProfilesByIds } from "@/lib/data/supabaseAdapter";
import { sendWatchHeartbeat, trackPlaybackView } from "@/lib/data/videoAnalytics";
import { triggerHaptic } from "@/lib/utils/haptics";
import { formatViewCount } from "@/lib/utils/postMetrics";
import { useAuth } from "@/providers/AuthProvider";

interface ReelItem {
  id: string;
  user_id: string;
  title: string | null;
  content: string;
  media_urls: string[] | null;
  thumbnail_url: string | null;
  view_count: number;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
}

interface ReelComment {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export default function VideoReelsScreen() {
  const queryClient = useQueryClient();
  const { id: initialId } = useLocalSearchParams<{ id?: string }>();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? null;
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 860;

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [likeOverrides, setLikeOverrides] = useState<
    Record<string, { liked: boolean; count: number }>
  >({});
  const [followOverrides, setFollowOverrides] = useState<Record<string, boolean>>({});
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const wheelLockRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const slideY = useRef(new Animated.Value(0)).current;
  const slideOpacity = useRef(new Animated.Value(1)).current;
  const transitionDirRef = useRef<1 | -1>(1);
  const watchRef = useRef<{
    postId: string;
    counted: boolean;
    inFlight: boolean;
    accumulated: number;
    pendingDelta: number;
    lastTime: number;
    duration: number;
    lastBeat: number;
  }>({
    postId: "",
    counted: false,
    inFlight: false,
    accumulated: 0,
    pendingDelta: 0,
    lastTime: 0,
    duration: 0,
    lastBeat: Date.now(),
  });

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Clips — Postrama";
    }
  }, []);

  const { data: reels = [], isLoading } = useQuery({
    queryKey: ["video-reels-posts", currentUserId],
    queryFn: async (): Promise<ReelItem[]> => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from("posts")
        .select(
          "id, user_id, title, content, media_urls, thumbnail_url, view_count, is_clip"
        )
        .eq("media_type", "video")
        .is("community_id", null)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error || !data) return [];

      const reelOnly = data.filter(
        (r) => Boolean(r.is_clip) || /#shorts?\b|#reels?\b/i.test(r.content ?? "")
      );
      if (reelOnly.length === 0) return [];

      const postIds = reelOnly.map((r) => r.id);
      const userIds = Array.from(new Set(reelOnly.map((r) => r.user_id).filter(Boolean)));

      const [profiles, likesRes, commentsRes] = await Promise.all([
        sbGetProfilesByIds(userIds),
        supabase.from("likes").select("post_id, user_id").in("post_id", postIds),
        supabase.from("comments").select("post_id").in("post_id", postIds),
      ]);

      const likeCountMap: Record<string, number> = {};
      const likedByMeMap: Record<string, boolean> = {};
      for (const l of likesRes.data ?? []) {
        likeCountMap[l.post_id] = (likeCountMap[l.post_id] ?? 0) + 1;
        if (currentUserId && l.user_id === currentUserId) {
          likedByMeMap[l.post_id] = true;
        }
      }

      const commentCountMap: Record<string, number> = {};
      for (const c of commentsRes.data ?? []) {
        commentCountMap[c.post_id] = (commentCountMap[c.post_id] ?? 0) + 1;
      }

      return reelOnly.map((r) => {
        const p = profiles[r.user_id];
        return {
          id: r.id,
          user_id: r.user_id,
          title: r.title ?? null,
          content: r.content ?? "",
          media_urls: Array.isArray(r.media_urls) ? (r.media_urls as string[]) : null,
          thumbnail_url: r.thumbnail_url ?? null,
          view_count: r.view_count ?? 0,
          author_username: p?.username ?? "member",
          author_display_name: p?.display_name ?? p?.username ?? "Member",
          author_avatar_url: p?.avatar_url ?? null,
          like_count: likeCountMap[r.id] ?? 0,
          comment_count: commentCountMap[r.id] ?? 0,
          liked_by_me: Boolean(likedByMeMap[r.id]),
        };
      });
    },
  });

  // Jump directly to shared reel id if present
  useEffect(() => {
    if (!initialId || reels.length === 0) return;
    const idx = reels.findIndex((r) => r.id === initialId);
    if (idx >= 0) setActiveIndex(idx);
  }, [initialId, reels]);

  // Keep activeIndex in bounds
  useEffect(() => {
    if (activeIndex >= reels.length && reels.length > 0) {
      setActiveIndex(reels.length - 1);
    }
  }, [activeIndex, reels.length]);

  const activeReel = reels[activeIndex] ?? null;

  // Fetch following status for active creator
  const { data: serverFollowing = false } = useQuery({
    queryKey: ["reel-follow", currentUserId, activeReel?.user_id],
    queryFn: async () => {
      if (!supabase || !currentUserId || !activeReel?.user_id) return false;
      const { data } = await supabase
        .from("follows")
        .select("id")
        .eq("follower_id", currentUserId)
        .eq("following_id", activeReel.user_id)
        .maybeSingle();
      return Boolean(data);
    },
    enabled: Boolean(currentUserId && activeReel?.user_id && activeReel.user_id !== currentUserId),
  });

  // Inline comments query (stays INSIDE /video/reels — never opens /post/...)
  const { data: reelComments = [], isLoading: loadingComments } = useQuery({
    queryKey: ["reel-comments", activeReel?.id],
    queryFn: async (): Promise<ReelComment[]> => {
      if (!supabase || !activeReel?.id) return [];
      const { data, error } = await supabase
        .from("comments")
        .select("id, user_id, content, created_at")
        .eq("post_id", activeReel.id)
        .order("created_at", { ascending: false })
        .limit(60);
      if (error || !data) return [];
      const profs = await sbGetProfilesByIds(data.map((c) => c.user_id));
      return data.map((c) => ({
        ...c,
        username: profs[c.user_id]?.username ?? "member",
        display_name: profs[c.user_id]?.display_name ?? "Member",
        avatar_url: profs[c.user_id]?.avatar_url ?? null,
      }));
    },
    enabled: Boolean(commentsOpen && activeReel?.id),
  });

  const runSlideTransition = useCallback(
    (direction: 1 | -1, updateIndex: () => void) => {
      transitionDirRef.current = direction;
      Animated.parallel([
        Animated.timing(slideY, {
          toValue: -direction * 46,
          duration: 120,
          easing: Easing.out(Easing.quad),
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(slideOpacity, {
          toValue: 0.2,
          duration: 120,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]).start(() => {
        updateIndex();
        slideY.setValue(direction * 46);
        slideOpacity.setValue(0.25);
        Animated.parallel([
          Animated.spring(slideY, {
            toValue: 0,
            tension: 78,
            friction: 11,
            useNativeDriver: Platform.OS !== "web",
          }),
          Animated.timing(slideOpacity, {
            toValue: 1,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== "web",
          }),
        ]).start();
      });
    },
    [slideY, slideOpacity]
  );

  const goNext = useCallback(() => {
    if (reels.length <= 1 || activeIndex >= reels.length - 1) return;
    triggerHaptic("light");
    runSlideTransition(1, () => {
      setActiveIndex((i) => Math.min(reels.length - 1, i + 1));
      setPaused(false);
      setProgress(0);
    });
  }, [reels.length, activeIndex, runSlideTransition]);

  const goPrev = useCallback(() => {
    if (reels.length <= 1 || activeIndex <= 0) return;
    triggerHaptic("light");
    runSlideTransition(-1, () => {
      setActiveIndex((i) => Math.max(0, i - 1));
      setPaused(false);
      setProgress(0);
    });
  }, [reels.length, activeIndex, runSlideTransition]);

  // Reset watch tracker & attempt autoplay with sound when switching reels
  useEffect(() => {
    if (!activeReel) return;
    watchRef.current = {
      postId: activeReel.id,
      counted: false,
      inFlight: false,
      accumulated: 0,
      pendingDelta: 0,
      lastTime: 0,
      duration: 0,
      lastBeat: Date.now(),
    };
    setPaused(false);
    setProgress(0);

    if (Platform.OS === "web" && videoRef.current) {
      const el = videoRef.current;
      el.currentTime = 0;
      el.muted = muted;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // If browser blocks unmuted autoplay on first visit, fall back to muted autoplay
          el.muted = true;
          setMuted(true);
          void el.play().catch(() => {});
        });
      }
    }
  }, [activeReel?.id]);

  // Sync mute state immediately on the active video element
  useEffect(() => {
    if (Platform.OS === "web" && videoRef.current) {
      videoRef.current.muted = muted;
      if (!paused && videoRef.current.paused) {
        void videoRef.current.play().catch(() => {});
      }
    }
  }, [muted, paused]);

  // Keyboard navigation (ArrowDown / ArrowUp / Space) on desktop web
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (commentsOpen || shareOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => {
          const next = !p;
          if (videoRef.current) {
            if (next) videoRef.current.pause();
            else void videoRef.current.play().catch(() => {});
          }
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNext, goPrev, commentsOpen, shareOpen]);

  const handleTogglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (paused || el.paused) {
      setPaused(false);
      void el.play().catch(() => {});
    } else {
      setPaused(true);
      el.pause();
    }
  };

  const handleToggleMute = () => {
    triggerHaptic("light");
    setMuted((m) => !m);
  };

  const handleWheel = (e: any) => {
    if (commentsOpen || shareOpen) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 420) return;
    const dy = e?.nativeEvent?.deltaY ?? e?.deltaY ?? 0;
    if (Math.abs(dy) < 28) return;
    wheelLockRef.current = now;
    if (dy > 0) goNext();
    else goPrev();
  };

  const handleTouchStart = (e: any) => {
    touchStartYRef.current = e?.nativeEvent?.pageY ?? null;
  };

  const handleTouchEnd = (e: any) => {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null) return;
    const endY = e?.nativeEvent?.pageY ?? startY;
    const diff = startY - endY;
    if (Math.abs(diff) < 55) return;
    if (diff > 0) goNext();
    else goPrev();
  };

  const activeLike = activeReel
    ? likeOverrides[activeReel.id] ?? {
        liked: activeReel.liked_by_me,
        count: activeReel.like_count,
      }
    : { liked: false, count: 0 };

  const isFollowing = activeReel
    ? followOverrides[activeReel.user_id] ?? serverFollowing
    : false;

  const handleToggleLike = async () => {
    if (!activeReel || !supabase) return;
    if (!isAuthenticated || !currentUserId) {
      router.push({ pathname: "/auth", params: { next: "/video/reels" } });
      return;
    }
    triggerHaptic("medium");
    const nextLiked = !activeLike.liked;
    const nextCount = Math.max(0, activeLike.count + (nextLiked ? 1 : -1));
    setLikeOverrides((prev) => ({
      ...prev,
      [activeReel.id]: { liked: nextLiked, count: nextCount },
    }));
    try {
      if (nextLiked) {
        await supabase.from("likes").insert({
          post_id: activeReel.id,
          user_id: currentUserId,
        });
      } else {
        await supabase
          .from("likes")
          .delete()
          .eq("post_id", activeReel.id)
          .eq("user_id", currentUserId);
      }
    } catch {
      setLikeOverrides((prev) => ({
        ...prev,
        [activeReel.id]: activeLike,
      }));
    }
  };

  const handleToggleFollow = async () => {
    if (!activeReel || activeReel.user_id === currentUserId) return;
    if (!isAuthenticated || !currentUserId) {
      router.push({ pathname: "/auth", params: { next: "/video/reels" } });
      return;
    }
    const prev = isFollowing;
    setFollowOverrides((m) => ({ ...m, [activeReel.user_id]: !prev }));
    try {
      const next = await toggleFollowUser(activeReel.user_id, currentUserId, prev);
      setFollowOverrides((m) => ({ ...m, [activeReel.user_id]: next }));
    } catch {
      setFollowOverrides((m) => ({ ...m, [activeReel.user_id]: prev }));
    }
  };

  const handlePostComment = async () => {
    const trimmed = commentText.trim();
    if (!trimmed || !activeReel || !supabase || postingComment) return;
    if (!isAuthenticated || !currentUserId) {
      router.push({ pathname: "/auth", params: { next: "/video/reels" } });
      return;
    }
    setPostingComment(true);
    try {
      const { error } = await supabase.from("comments").insert({
        post_id: activeReel.id,
        user_id: currentUserId,
        content: trimmed,
      });
      if (!error) {
        setCommentText("");
        triggerHaptic("success");
        await queryClient.invalidateQueries({ queryKey: ["reel-comments", activeReel.id] });
        await queryClient.invalidateQueries({ queryKey: ["video-reels-posts"] });
      }
    } finally {
      setPostingComment(false);
    }
  };

  const reelCaption = useMemo(() => {
    if (!activeReel) return "";
    return activeReel.title || activeReel.content.replace(/#shorts?\b|#reels?\b/gi, "").trim() || "Untitled clip";
  }, [activeReel]);

  const availHeight = Math.max(420, height - 108);
  const frameHeight = Math.min(availHeight, 820);
  const frameWidth = isDesktop
    ? Math.min(Math.round(frameHeight * (9 / 16)), width - 360)
    : Math.min(width, Math.round(availHeight * (9 / 16)));

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center" style={{ backgroundColor: "#000000" }}>
        <ActivityIndicator size="large" color="#fa8231" />
        <VideoBottomNav active="clips" />
      </SafeAreaView>
    );
  }

  if (!activeReel) {
    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: "#000000" }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 }}>
          <Clapperboard size={34} color="#c8a34b" />
          <Text style={{ fontSize: 18, fontWeight: "900", color: "#f5f0e6" }}>
            No Clips yet
          </Text>
          <Text style={{ fontSize: 13, color: "#9e9890", textAlign: "center" }}>
            Short vertical videos live strictly here — upload one to start the stream!
          </Text>
          <Pressable
            onPress={() =>
              router.push({ pathname: "/video/upload" as never, params: { kind: "clip" } } as never)
            }
            style={{
              marginTop: 6,
              borderRadius: 999,
              backgroundColor: "#fa8231",
              paddingHorizontal: 20,
              paddingVertical: 10,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "900", color: "#000000" }}>
              Upload your first clip ✦
            </Text>
          </Pressable>
        </View>
        <VideoBottomNav active="clips" />
      </SafeAreaView>
    );
  }

  const mediaUrl = activeReel.media_urls?.[0] ?? null;
  const nextReelUrl = reels[activeIndex + 1]?.media_urls?.[0] ?? null;
  const prevReelUrl = reels[activeIndex - 1]?.media_urls?.[0] ?? null;

  const renderActionRail = (compact: boolean) => (
    <View style={{ alignItems: "center", gap: compact ? 14 : 16 }}>
      {/* Mute / Unmute */}
      <Pressable
        onPress={handleToggleMute}
        accessibilityLabel={muted ? "Unmute clip" : "Mute clip"}
        style={{ alignItems: "center", gap: 4 }}
      >
        <View
          style={{
            width: compact ? 42 : 46,
            height: compact ? 42 : 46,
            borderRadius: 23,
            backgroundColor: muted ? "rgba(250,130,49,0.22)" : "rgba(255,255,255,0.12)",
            borderWidth: 1,
            borderColor: muted ? "#fa8231" : "rgba(255,255,255,0.18)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {muted ? (
            <VolumeX size={20} color="#fa8231" />
          ) : (
            <Volume2 size={20} color="#ffffff" />
          )}
        </View>
        <Text style={{ fontSize: 10.5, fontWeight: "700", color: muted ? "#fa8231" : "#e5e0d8" }}>
          {muted ? "Sound" : "On"}
        </Text>
      </Pressable>

      {/* Like */}
      <Pressable onPress={() => void handleToggleLike()} style={{ alignItems: "center", gap: 4 }}>
        <View
          style={{
            width: compact ? 42 : 46,
            height: compact ? 42 : 46,
            borderRadius: 23,
            backgroundColor: activeLike.liked ? "rgba(239,68,68,0.2)" : "rgba(255,255,255,0.12)",
            borderWidth: 1,
            borderColor: activeLike.liked ? "#ef4444" : "rgba(255,255,255,0.18)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Heart
            size={20}
            color={activeLike.liked ? "#ef4444" : "#ffffff"}
            fill={activeLike.liked ? "#ef4444" : "none"}
          />
        </View>
        <Text style={{ fontSize: 11, fontWeight: "800", color: "#f5f0e6" }}>
          {activeLike.count}
        </Text>
      </Pressable>

      {/* Comment (opens inline drawer — never leaves /video/reels!) */}
      <Pressable
        onPress={() => {
          triggerHaptic("light");
          setCommentsOpen(true);
        }}
        style={{ alignItems: "center", gap: 4 }}
      >
        <View
          style={{
            width: compact ? 42 : 46,
            height: compact ? 42 : 46,
            borderRadius: 23,
            backgroundColor: "rgba(255,255,255,0.12)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.18)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MessageCircle size={20} color="#ffffff" />
        </View>
        <Text style={{ fontSize: 11, fontWeight: "800", color: "#f5f0e6" }}>
          {activeReel.comment_count}
        </Text>
      </Pressable>

      {/* Save */}
      <Pressable
        onPress={() => {
          triggerHaptic("light");
          setSavedIds((prev) => ({ ...prev, [activeReel.id]: !prev[activeReel.id] }));
        }}
        style={{ alignItems: "center", gap: 4 }}
      >
        <View
          style={{
            width: compact ? 42 : 46,
            height: compact ? 42 : 46,
            borderRadius: 23,
            backgroundColor: savedIds[activeReel.id]
              ? "rgba(200,163,75,0.22)"
              : "rgba(255,255,255,0.12)",
            borderWidth: 1,
            borderColor: savedIds[activeReel.id] ? "#c8a34b" : "rgba(255,255,255,0.18)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Bookmark
            size={20}
            color={savedIds[activeReel.id] ? "#c8a34b" : "#ffffff"}
            fill={savedIds[activeReel.id] ? "#c8a34b" : "none"}
          />
        </View>
        <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#e5e0d8" }}>
          {savedIds[activeReel.id] ? "Saved" : "Save"}
        </Text>
      </Pressable>

      {/* Share */}
      <Pressable
        onPress={() => setShareOpen(true)}
        style={{ alignItems: "center", gap: 4 }}
      >
        <View
          style={{
            width: compact ? 42 : 46,
            height: compact ? 42 : 46,
            borderRadius: 23,
            backgroundColor: "rgba(255,255,255,0.12)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.18)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Share2 size={19} color="#ffffff" />
        </View>
        <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#e5e0d8" }}>
          Share
        </Text>
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      <View
        style={{
          flex: 1,
          flexDirection: isDesktop ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: isDesktop ? 24 : 0,
          gap: isDesktop ? 22 : 0,
          position: "relative",
        }}
        {...(Platform.OS === "web"
          ? { onWheel: handleWheel }
          : {})}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* DESKTOP LEFT PANEL — Creator info & title (matching YouTube Shorts screenshot) */}
        {isDesktop ? (
          <View style={{ width: 250, alignSelf: "flex-end", paddingBottom: 42, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/video/channel/[username]" as never,
                    params: { username: activeReel.author_username },
                  } as never)
                }
              >
                <Avatar
                  sizePx={38}
                  src={activeReel.author_avatar_url}
                  fallback={activeReel.author_display_name}
                />
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/video/channel/[username]" as never,
                    params: { username: activeReel.author_username },
                  } as never)
                }
                style={{ flex: 1 }}
              >
                <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
                  @{activeReel.author_username}
                </Text>
              </Pressable>
              {activeReel.user_id !== currentUserId ? (
                <Pressable
                  onPress={() => void handleToggleFollow()}
                  style={{
                    borderRadius: 999,
                    backgroundColor: isFollowing ? "#1f1f22" : "#f5f0e6",
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "900",
                      color: isFollowing ? "#f5f0e6" : "#000000",
                    }}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={{ fontSize: 15, fontWeight: "800", color: "#ffffff", lineHeight: 21 }}>
              {reelCaption}
            </Text>
            <Text style={{ fontSize: 12, color: "#9e9890" }}>
              {formatViewCount(activeReel.view_count)} views · {activeIndex + 1} / {reels.length}
            </Text>
          </View>
        ) : null}

        {/* CENTER — 9:16 AUTO-PLAYING LOOPING REEL STAGE (with spring slide transition) */}
        <Animated.View
          style={{
            width: isDesktop ? frameWidth : "100%",
            height: isDesktop ? frameHeight : "100%",
            maxWidth: isDesktop ? undefined : frameWidth,
            alignSelf: "center",
            opacity: slideOpacity,
            transform: [{ translateY: slideY }],
          }}
        >
        <Pressable
          onPress={handleTogglePlay}
          style={{
            width: "100%",
            height: "100%",
            borderRadius: isDesktop ? 22 : Platform.OS === "web" && width > 500 ? 18 : 0,
            overflow: "hidden",
            backgroundColor: "#000000",
            borderWidth: isDesktop ? 1.3 : 0,
            borderColor: "#262523",
            position: "relative",
          }}
        >
          {mediaUrl && Platform.OS === "web" ? (
            React.createElement("video", {
              key: activeReel.id,
              ref: videoRef,
              src: mediaUrl,
              poster: activeReel.thumbnail_url ?? undefined,
              autoPlay: true,
              loop: true,
              muted,
              playsInline: true,
              preload: "auto",
              onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) => {
                const el = e.currentTarget;
                const st = watchRef.current;
                if (st.postId !== activeReel.id) return;
                const curr = Number.isFinite(el.currentTime) ? el.currentTime : 0;
                const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
                if (dur > 0) setProgress(Math.min(1, curr / dur));
                st.duration = dur;
                const delta = curr - st.lastTime;
                st.lastTime = curr;
                if (delta > 0 && delta <= 2.5) {
                  st.accumulated += delta;
                  st.pendingDelta += delta;
                }
                const threshold = dur > 0 ? Math.min(3, dur * 0.3) : 3;
                if (!st.counted && !st.inFlight && st.accumulated >= threshold) {
                  st.inFlight = true;
                  void trackPlaybackView(activeReel.id, currentUserId).then(() => {
                    st.counted = true;
                    st.inFlight = false;
                  });
                }
                if (Date.now() - st.lastBeat >= 15000 && st.pendingDelta >= 1) {
                  const pending = st.pendingDelta;
                  st.pendingDelta = 0;
                  st.lastBeat = Date.now();
                  void sendWatchHeartbeat({
                    postId: activeReel.id,
                    userId: currentUserId,
                    watchedDelta: pending,
                    currentSecond: curr,
                    durationSeconds: dur,
                  });
                }
              },
              style: {
                width: "100%",
                height: "100%",
                objectFit: isDesktop ? "cover" : "contain",
                display: "block",
                backgroundColor: "#000000",
              },
            })
          ) : null}

          {/* Subtle Pause indicator only when user paused */}
          {paused ? (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                inset: 0,
                backgroundColor: "rgba(0,0,0,0.28)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: "rgba(0,0,0,0.65)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Play size={28} color="#ffffff" fill="#ffffff" />
              </View>
            </View>
          ) : null}

          {/* Floating "Tap for sound" chip if autoplay started muted */}
          {muted ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setMuted(false);
              }}
              style={{
                position: "absolute",
                top: 14,
                left: 14,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 999,
                backgroundColor: "rgba(0,0,0,0.72)",
                borderWidth: 1,
                borderColor: "#fa8231",
                paddingHorizontal: 11,
                paddingVertical: 6,
              }}
            >
              <VolumeX size={13} color="#fa8231" />
              <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#f5f0e6" }}>
                Tap for sound
              </Text>
            </Pressable>
          ) : null}

          {/* PHONE / NARROW OVERLAYS — Action rail + creator caption */}
          {!isDesktop ? (
            <>
              <View style={{ position: "absolute", right: 12, bottom: 96, zIndex: 4 }}>
                {renderActionRail(true)}
              </View>
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  paddingLeft: 14,
                  paddingRight: 78,
                  paddingBottom: 22,
                  paddingTop: 28,
                  backgroundColor: "rgba(0,0,0,0.48)",
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Avatar
                    sizePx={34}
                    src={activeReel.author_avatar_url}
                    fallback={activeReel.author_display_name}
                  />
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/video/channel/[username]" as never,
                        params: { username: activeReel.author_username },
                      } as never)
                    }
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: "900", color: "#ffffff" }}>
                      @{activeReel.author_username}
                    </Text>
                  </Pressable>
                  {activeReel.user_id !== currentUserId ? (
                    <Pressable
                      onPress={() => void handleToggleFollow()}
                      style={{
                        borderRadius: 999,
                        backgroundColor: isFollowing ? "rgba(0,0,0,0.65)" : "#fa8231",
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: "900", color: "#000000" }}>
                        {isFollowing ? "Following" : "Follow"}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={{ fontSize: 13.5, fontWeight: "700", color: "#ffffff" }}>
                  {reelCaption}
                </Text>
              </View>
            </>
          ) : null}

          {/* Bottom orange progress bar */}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 3,
              backgroundColor: "rgba(255,255,255,0.18)",
            }}
          >
            <View
              style={{
                width: `${Math.round(progress * 100)}%`,
                height: "100%",
                backgroundColor: "#fa8231",
              }}
            />
          </View>
        </Pressable>
        </Animated.View>

        {/* Preload adjacent reels off-screen so swiping starts with zero buffering lag */}
        {Platform.OS === "web" ? (
          <View
            pointerEvents="none"
            style={{ position: "absolute", width: 0, height: 0, opacity: 0, overflow: "hidden" }}
          >
            {nextReelUrl
              ? React.createElement("video", {
                  key: `preload-next-${nextReelUrl}`,
                  src: nextReelUrl,
                  preload: "auto",
                  muted: true,
                  playsInline: true,
                })
              : null}
            {prevReelUrl
              ? React.createElement("video", {
                  key: `preload-prev-${prevReelUrl}`,
                  src: prevReelUrl,
                  preload: "metadata",
                  muted: true,
                  playsInline: true,
                })
              : null}
          </View>
        ) : null}

        {/* DESKTOP RIGHT ACTION RAIL (matching YouTube Shorts screenshot) */}
        {isDesktop ? (
          <View style={{ alignSelf: "flex-end", paddingBottom: 14 }}>
            {renderActionRail(false)}
          </View>
        ) : null}

        {/* DESKTOP FAR-RIGHT ↑ / ↓ REEL SWITCHER */}
        {isDesktop && reels.length > 1 ? (
          <View
            style={{
              position: "absolute",
              right: 22,
              top: "50%",
              transform: [{ translateY: -50 }],
              gap: 12,
            }}
          >
            <Pressable
              disabled={activeIndex === 0}
              onPress={goPrev}
              accessibilityLabel="Previous clip"
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#18181b",
                borderWidth: 1,
                borderColor: "#2e2c2a",
                opacity: activeIndex === 0 ? 0.35 : 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ArrowUp size={20} color="#f5f0e6" />
            </Pressable>
            <Pressable
              disabled={activeIndex >= reels.length - 1}
              onPress={goNext}
              accessibilityLabel="Next clip"
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#18181b",
                borderWidth: 1,
                borderColor: "#2e2c2a",
                opacity: activeIndex >= reels.length - 1 ? 0.35 : 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ArrowDown size={20} color="#f5f0e6" />
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Inline Comments Drawer — stays inside /video/reels, NEVER opens /post/... */}
      <Modal
        visible={commentsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCommentsOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.65)" }}
        >
          <Pressable style={{ flex: 1 }} onPress={() => setCommentsOpen(false)} />
          <View
            style={{
              maxHeight: "72%",
              backgroundColor: "#111113",
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              borderTopWidth: 1.3,
              borderColor: "#2e2c2a",
              padding: 16,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                Comments ({activeReel.comment_count})
              </Text>
              <Pressable onPress={() => setCommentsOpen(false)}>
                <X size={20} color="#9e9890" />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 10 }}>
              {loadingComments ? (
                <ActivityIndicator color="#fa8231" style={{ paddingVertical: 20 }} />
              ) : reelComments.length === 0 ? (
                <Text style={{ fontSize: 13, color: "#9e9890", paddingVertical: 20, textAlign: "center" }}>
                  No comments yet — be the first!
                </Text>
              ) : (
                reelComments.map((c) => (
                  <View key={c.id} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                    <Avatar sizePx={30} src={c.avatar_url} fallback={c.display_name} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 12, fontWeight: "800", color: "#fa8231" }}>
                        @{c.username}
                      </Text>
                      <Text style={{ fontSize: 13.5, color: "#f5f0e6", lineHeight: 19 }}>
                        {c.content}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput
                value={commentText}
                onChangeText={setCommentText}
                placeholder="Add a comment..."
                placeholderTextColor="#6e6a64"
                onSubmitEditing={() => void handlePostComment()}
                style={{
                  flex: 1,
                  borderRadius: 999,
                  backgroundColor: "#09090b",
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  fontSize: 16,
                  color: "#f5f0e6",
                }}
              />
              <Pressable
                disabled={!commentText.trim() || postingComment}
                onPress={() => void handlePostComment()}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: commentText.trim() ? "#fa8231" : "#242321",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Send size={16} color={commentText.trim() ? "#000000" : "#78736c"} />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <ShareVideoModal
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        title={reelCaption}
        url={`https://postrama.com/video/reels?id=${activeReel.id}`}
      />

      <VideoBottomNav active="clips" />
    </SafeAreaView>
  );
}
