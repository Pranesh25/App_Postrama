import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Clapperboard, MessageCircle, Share2 } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import { VideoBottomNav } from "@/components/video/VideoBottomNav";
import { supabase } from "@/integrations/supabase/client";
import { sendWatchHeartbeat, trackPlaybackView } from "@/lib/data/videoAnalytics";
import { useAuth } from "@/providers/AuthProvider";
import { formatViewCount } from "@/lib/utils/postMetrics";

type ReelRow = {
  id: string;
  user_id: string;
  title: string | null;
  content: string;
  media_urls: string[] | null;
  view_count: number | null;
  author_username: string;
};

export default function VideoReelsScreen() {
  const { user } = useAuth();
  const currentUserId = user?.id ?? null;
  const [shareTarget, setShareTarget] = useState<{ id: string; title: string } | null>(
    null
  );
  const reelWatchMap = useRef<
    Record<
      string,
      {
        viewCounted: boolean;
        viewInFlight: boolean;
        accumulated: number;
        pendingDelta: number;
        lastTime: number;
        duration: number;
        lastBeat: number;
      }
    >
  >({});

  const getReelState = (id: string) => {
    if (!reelWatchMap.current[id]) {
      reelWatchMap.current[id] = {
        viewCounted: false,
        viewInFlight: false,
        accumulated: 0,
        pendingDelta: 0,
        lastTime: 0,
        duration: 0,
        lastBeat: Date.now(),
      };
    }
    return reelWatchMap.current[id];
  };

  const flushReelBeat = (id: string, curr?: number, dur?: number) => {
    const st = getReelState(id);
    if (st.pendingDelta < 0.5) return;
    const delta = st.pendingDelta;
    st.pendingDelta = 0;
    st.lastBeat = Date.now();
    void sendWatchHeartbeat({
      postId: id,
      userId: currentUserId,
      watchedDelta: delta,
      currentSecond: curr ?? st.lastTime,
      durationSeconds: dur ?? st.duration,
    });
  };

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Clips — Postrama";
    }
  }, []);

  const { data: reels = [], isLoading } = useQuery({
    queryKey: ["video-reels-posts"],
    queryFn: async (): Promise<ReelRow[]> => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from("posts")
        .select("id, user_id, title, content, media_urls, view_count, is_clip")
        .eq("media_type", "video")
        .is("community_id", null)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error || !data) return [];

      const reelOnly = data.filter(
        (r) => Boolean(r.is_clip) || /#shorts?\b|#reels?\b/i.test(r.content ?? "")
      );
      const userIds = Array.from(new Set(reelOnly.map((r) => r.user_id).filter(Boolean)));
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

      return reelOnly.map((r) => ({
        id: r.id,
        user_id: r.user_id,
        title: r.title ?? null,
        content: r.content ?? "",
        media_urls: Array.isArray(r.media_urls) ? (r.media_urls as string[]) : null,
        view_count: r.view_count ?? 0,
        author_username: profMap.get(r.user_id) ?? "member",
      }));
    },
  });

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      {/* Header */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 10,
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 460,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Clapperboard size={17} color="#c8a34b" />
              <Text style={{ fontSize: 19, fontWeight: "900", color: "#f5f0e6" }}>
                Clips
              </Text>
            </View>
            <Svg width={52} height={6} viewBox="0 0 52 6">
              <Path
                d="M1 3 Q7 0 13 3 T26 3 T39 3 T51 3"
                fill="none"
                stroke="#c8a34b"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 24,
          alignItems: "center",
          gap: 18,
        }}
      >
        {isLoading ? (
          <ActivityIndicator color="#c8a34b" style={{ paddingVertical: 60 }} />
        ) : reels.length === 0 ? (
          <View
            style={{
              width: "100%",
              maxWidth: 420,
              borderRadius: 24,
              borderWidth: 1.4,
              borderStyle: "dashed",
              borderColor: "rgba(200,163,75,0.4)",
              backgroundColor: "#0e0e10",
              paddingHorizontal: 24,
              paddingVertical: 72,
              alignItems: "center",
              gap: 10,
              marginTop: 24,
            }}
          >
            <Clapperboard size={30} color="#c8a34b" />
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
              No Clips yet
            </Text>
            <Text style={{ fontSize: 12.5, color: "#9e9890", textAlign: "center" }}>
              Short vertical videos appear here.
            </Text>
            <Pressable
              onPress={() =>
                router.push({ pathname: "/video/upload" as never, params: { kind: "clip" } } as never)
              }
              style={{
                marginTop: 6,
                borderRadius: 999,
                backgroundColor: "#fa8231",
                paddingHorizontal: 18,
                paddingVertical: 9,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                Upload your first clip ✦
              </Text>
            </Pressable>
          </View>
        ) : (
          reels.map((reel) => {
            const mediaUrl = reel.media_urls?.[0] ?? null;
            return (
              <View
                key={reel.id}
                style={{
                  width: "100%",
                  maxWidth: 400,
                  aspectRatio: 9 / 15,
                  borderRadius: 24,
                  overflow: "hidden",
                  backgroundColor: "#131315",
                  borderWidth: 1.4,
                  borderColor: "#2e2c2a",
                  position: "relative",
                }}
              >
                {mediaUrl && Platform.OS === "web" ? (
                  React.createElement("video", {
                    src: mediaUrl,
                    controls: true,
                    loop: true,
                    playsInline: true,
                    preload: "metadata",
                    onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) => {
                      const el = e.currentTarget;
                      const st = getReelState(reel.id);
                      const now = Number.isFinite(el.currentTime) ? el.currentTime : 0;
                      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
                      st.duration = dur;
                      const delta = now - st.lastTime;
                      st.lastTime = now;
                      if (delta > 0 && delta <= 2.5) {
                        st.accumulated += delta;
                        st.pendingDelta += delta;
                      }
                      const threshold = dur > 0 ? Math.min(3, dur * 0.3) : 3;
                      if (!st.viewCounted && !st.viewInFlight && st.accumulated >= threshold) {
                        st.viewInFlight = true;
                        void trackPlaybackView(reel.id, currentUserId).then(() => {
                          st.viewCounted = true;
                          st.viewInFlight = false;
                        });
                      }
                      if (Date.now() - st.lastBeat >= 15000 && st.pendingDelta >= 1) {
                        flushReelBeat(reel.id, now, dur);
                      }
                    },
                    onPause: (e: React.SyntheticEvent<HTMLVideoElement>) =>
                      flushReelBeat(reel.id, e.currentTarget.currentTime, e.currentTarget.duration),
                    style: {
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    },
                  })
                ) : null}

                {/* Right action buttons */}
                <View
                  style={{
                    position: "absolute",
                    right: 12,
                    bottom: 84,
                    gap: 14,
                    alignItems: "center",
                  }}
                >
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/post/[postId]",
                        params: { postId: reel.id },
                      })
                    }
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: "rgba(0,0,0,0.65)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MessageCircle size={18} color="#ffffff" />
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setShareTarget({
                        id: reel.id,
                        title: reel.title || "Watch this clip on Postrama",
                      })
                    }
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: "rgba(0,0,0,0.65)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Share2 size={18} color="#ffffff" />
                  </Pressable>
                </View>

                {/* Bottom creator caption */}
                <View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    paddingHorizontal: 14,
                    paddingBottom: 52,
                    paddingTop: 18,
                    backgroundColor: "rgba(0,0,0,0.45)",
                  }}
                >
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/video/channel/[username]" as never,
                        params: { username: reel.author_username },
                      } as never)
                    }
                  >
                    <Text style={{ fontSize: 13, fontWeight: "800", color: "#fa8231" }}>
                      @{reel.author_username}
                    </Text>
                  </Pressable>
                  <Text
                    numberOfLines={2}
                    style={{ fontSize: 13.5, fontWeight: "700", color: "#ffffff", marginTop: 2 }}
                  >
                    {reel.title || "Untitled reel"}
                  </Text>
                  <Text style={{ fontSize: 11, color: "#c8c2b8", marginTop: 2 }}>
                    {formatViewCount(reel.view_count ?? 0)} views
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <ShareVideoModal
        visible={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        title={shareTarget?.title || "Watch on Postrama"}
        url={shareTarget ? `https://postrama.com/video/${shareTarget.id}` : "https://postrama.com/video"}
      />

      <VideoBottomNav active="clips" />
    </SafeAreaView>
  );
}
