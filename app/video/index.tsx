import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Film, Play, Zap } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { VideoBottomNav } from "@/components/video/VideoBottomNav";
import { supabase } from "@/integrations/supabase/client";
import { formatRelativeTime, formatViewCount } from "@/lib/utils/postMetrics";

const CATEGORIES = ["All", "Tech", "Music", "Vlogs", "Design", "Gaming", "News"] as const;

type VideoPostRow = {
  id: string;
  user_id: string;
  title: string | null;
  content: string;
  media_urls: string[] | null;
  thumbnail_url: string | null;
  view_count: number | null;
  created_at: string;
  author_username: string;
  author_display_name: string;
};

/**
 * Hybrid Shelf /video Home page with dedicated VideoBottomNav.
 * Long-form widescreen videos on top + vertical 9:16 Quick Clips/Reels shelf below.
 */
export default function VideoHomeScreen() {
  const [category, setCategory] = useState<string>("All");
  const { width } = useWindowDimensions();
  const numCols = width >= 960 ? 3 : width >= 620 ? 2 : 1;

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Video — Postrama";
    }
  }, []);

  const { data: allVideos = [], isLoading: loadingVideos } = useQuery({
    queryKey: ["video-hub-posts"],
    queryFn: async (): Promise<VideoPostRow[]> => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from("posts")
        .select("id, user_id, title, content, media_urls, thumbnail_url, view_count, created_at")
        .eq("media_type", "video")
        .is("community_id", null)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error || !data || data.length === 0) return [];

      const userIds = Array.from(new Set(data.map((r) => r.user_id).filter(Boolean)));
      const { data: profs } = await supabase
        .from("public_profiles")
        .select("id, username, display_name")
        .in("id", userIds);
      const profMap = new Map<string, { username: string; display_name: string }>();
      (profs ?? []).forEach((p) => {
        if (p.id) {
          profMap.set(p.id, {
            username: p.username ?? "member",
            display_name: p.display_name ?? p.username ?? "Member",
          });
        }
      });

      return data.map((row) => {
        const author = profMap.get(row.user_id);
        return {
          id: row.id,
          user_id: row.user_id,
          title: row.title ?? null,
          content: row.content ?? "",
          media_urls: Array.isArray(row.media_urls) ? (row.media_urls as string[]) : null,
          thumbnail_url: row.thumbnail_url ?? null,
          view_count: row.view_count ?? 0,
          created_at: row.created_at,
          author_username: author?.username ?? "member",
          author_display_name: author?.display_name ?? "Member",
        };
      });
    },
  });

  const isReel = (v: VideoPostRow) => /#shorts?\b|#reels?\b/i.test(v.content);

  const filteredVideos = useMemo(() => {
    const longs = allVideos.filter((v) => !isReel(v));
    if (category === "All") return longs;
    const re = new RegExp(`#${category.toLowerCase()}\\b`, "i");
    return longs.filter((v) => re.test(v.content));
  }, [allVideos, category]);

  const quickReels = useMemo(
    () => allVideos.filter((v) => isReel(v)).slice(0, 10),
    [allVideos]
  );

  const cardWidthStyle =
    numCols === 3
      ? { width: "31.8%" as const }
      : numCols === 2
        ? { width: "48.6%" as const }
        : { width: "100%" as const };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000", position: "relative" }}
    >
      {/* Sparse corner doodle stars */}
      <Svg
        width={60}
        height={60}
        viewBox="0 0 60 60"
        pointerEvents="none"
        style={{ position: "absolute", top: 68, right: 16, opacity: 0.25 }}
      >
        <Path
          d="M28 8 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
          fill="#c8a34b"
        />
        <Circle
          cx={12}
          cy={40}
          r={4}
          fill="none"
          stroke="#fa8231"
          strokeWidth={1.3}
        />
      </Svg>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 24,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 1080, gap: 18 }}>
          {/* Top Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Pressable
              onPress={() => router.replace("/")}
              accessibilityLabel="Back to Feed"
              style={({ pressed }) => [
                {
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: "#131315",
                  borderWidth: 1.3,
                  borderColor: "#2e2c2a",
                  alignItems: "center",
                  justifyContent: "center",
                },
                pressed && { opacity: 0.75 },
              ]}
            >
              <ArrowLeft size={18} color="#f5f0e6" strokeWidth={2.2} />
            </Pressable>

            <View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <Film size={18} color="#fa8231" />
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: "900",
                    color: "#f5f0e6",
                    letterSpacing: -0.3,
                  }}
                >
                  Video
                </Text>
              </View>
              <Svg width={56} height={6} viewBox="0 0 56 6">
                <Path
                  d="M1 3 Q7 0 13 3 T27 3 T41 3 T55 3"
                  fill="none"
                  stroke="#fa8231"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              </Svg>
            </View>
          </View>

          {/* Category Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexDirection: "row", gap: 8, paddingVertical: 2 }}
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={({ pressed }) => [
                    {
                      borderRadius: 999,
                      borderWidth: 1.2,
                      borderColor: active ? "#fa8231" : "#2e2c2a",
                      backgroundColor: active ? "#fa8231" : "#131315",
                      paddingHorizontal: 15,
                      paddingVertical: 7,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: active ? "800" : "600",
                      color: active ? "#ffffff" : "#e8dec8",
                    }}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Widescreen Videos Shelf */}
          <View style={{ gap: 12 }}>
            {loadingVideos ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 36 }} />
            ) : filteredVideos.length === 0 ? (
              <View
                style={{
                  borderRadius: 22,
                  borderWidth: 1.3,
                  borderStyle: "dashed",
                  borderColor: "#2e2c2a",
                  backgroundColor: "#0e0e10",
                  alignItems: "center",
                  paddingHorizontal: 20,
                  paddingVertical: 44,
                  gap: 10,
                }}
              >
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 26,
                    backgroundColor: "rgba(250,130,49,0.14)",
                    borderWidth: 1.4,
                    borderColor: "#fa8231",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Play size={22} color="#fa8231" fill="#fa8231" />
                </View>
                <Text style={{ fontSize: 15, fontWeight: "800", color: "#f5f0e6" }}>
                  No videos yet
                </Text>
                <Text style={{ fontSize: 12.5, color: "#9e9890", textAlign: "center" }}>
                  Tap + below to upload your first video.
                </Text>
              </View>
            ) : (
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: numCols === 1 ? "flex-start" : "space-between",
                  rowGap: 18,
                }}
              >
                {filteredVideos.map((vid) => {
                  const mediaUrl = vid.media_urls?.[0] ?? null;
                  const displayTitle =
                    vid.title || vid.content.slice(0, 64) || "Untitled video";
                  return (
                    <Pressable
                      key={vid.id}
                      onPress={() =>
                        router.push({
                          pathname: "/post/[postId]",
                          params: { postId: vid.id },
                        })
                      }
                      style={({ pressed }) => [
                        cardWidthStyle,
                        { gap: 8 },
                        pressed && { opacity: 0.84 },
                      ]}
                    >
                      <View
                        style={{
                          width: "100%",
                          aspectRatio: 16 / 9,
                          borderRadius: 16,
                          overflow: "hidden",
                          backgroundColor: "#131315",
                          borderWidth: 1.2,
                          borderColor: "#2e2c2a",
                          position: "relative",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {mediaUrl && Platform.OS === "web" ? (
                          React.createElement("video", {
                            src: mediaUrl,
                            muted: true,
                            preload: "metadata",
                            playsInline: true,
                            style: {
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              display: "block",
                            },
                          })
                        ) : null}

                        <View
                          style={{
                            position: "absolute",
                            width: 44,
                            height: 44,
                            borderRadius: 22,
                            backgroundColor: "rgba(0,0,0,0.68)",
                            borderWidth: 1.5,
                            borderColor: "#fa8231",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Play size={18} color="#fa8231" fill="#fa8231" />
                        </View>
                      </View>

                      <View style={{ paddingHorizontal: 2, gap: 2 }}>
                        <Text
                          numberOfLines={2}
                          style={{
                            fontSize: 13.5,
                            fontWeight: "800",
                            color: "#f5f0e6",
                            lineHeight: 19,
                          }}
                        >
                          {displayTitle}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                          @{vid.author_username} · {formatViewCount(vid.view_count ?? 0)} views ·{" "}
                          {formatRelativeTime(vid.created_at)}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Dashed Divider */}
          <View
            style={{
              borderBottomWidth: 1,
              borderStyle: "dashed",
              borderBottomColor: "#2e2c2a",
              marginTop: 4,
            }}
          />

          {/* Vertical 9:16 Quick Reels / Shorts Shelf */}
          <View style={{ gap: 12 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Zap size={16} color="#c8a34b" fill="#c8a34b" />
                <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                  Reels &amp; Shorts
                </Text>
              </View>

              <Pressable onPress={() => router.replace("/video/reels")}>
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#fa8231" }}>
                  See all →
                </Text>
              </Pressable>
            </View>

            {quickReels.length === 0 ? (
              <Pressable
                onPress={() =>
                  router.push({ pathname: "/video/upload", params: { kind: "reel" } })
                }
                style={{
                  borderRadius: 18,
                  borderWidth: 1.2,
                  borderStyle: "dashed",
                  borderColor: "rgba(200,163,75,0.4)",
                  backgroundColor: "#0e0e10",
                  paddingHorizontal: 18,
                  paddingVertical: 26,
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#e8dec8" }}>
                  No Reels yet
                </Text>
                <Text style={{ fontSize: 12, color: "#9e9890" }}>
                  Tap + below to upload your first short.
                </Text>
              </Pressable>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ flexDirection: "row", gap: 12 }}
              >
                {quickReels.map((reel) => {
                  const mediaUrl = reel.media_urls?.[0] ?? null;
                  return (
                    <Pressable
                      key={reel.id}
                      onPress={() => router.replace("/video/reels")}
                      style={({ pressed }) => [
                        {
                          width: 158,
                          aspectRatio: 9 / 14,
                          borderRadius: 18,
                          overflow: "hidden",
                          backgroundColor: "#131315",
                          borderWidth: 1.2,
                          borderColor: "#2e2c2a",
                          position: "relative",
                          justifyContent: "flex-end",
                        },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      {mediaUrl && Platform.OS === "web" ? (
                        React.createElement("video", {
                          src: mediaUrl,
                          muted: true,
                          preload: "metadata",
                          playsInline: true,
                          style: {
                            position: "absolute",
                            inset: 0,
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            display: "block",
                          },
                        })
                      ) : null}
                      <View
                        style={{
                          padding: 10,
                          backgroundColor: "rgba(0,0,0,0.58)",
                          gap: 2,
                        }}
                      >
                        <Text
                          numberOfLines={2}
                          style={{ fontSize: 12, fontWeight: "800", color: "#ffffff" }}
                        >
                          {reel.title || "Untitled reel"}
                        </Text>
                        <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#c8a34b" }}>
                          {formatViewCount(reel.view_count ?? 0)} views
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </ScrollView>

      <VideoBottomNav active="home" />
    </SafeAreaView>
  );
}
