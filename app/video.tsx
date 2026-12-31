import React, { useEffect, useState } from "react";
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
import {
  ArrowLeft,
  Film,
  Play,
  Plus,
  Zap,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { listClips } from "@/lib/data/contentRepository";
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
 * Concept 3 — Hybrid Shelf Video page:
 * Widescreen video grid on top + vertical 9:16 Quick Clips shelf below.
 * Connects directly to live video posts and clips in Supabase (no mock data).
 */
export default function VideoScreen() {
  const [category, setCategory] = useState<string>("All");
  const { width } = useWindowDimensions();

  // Responsive grid columns: 1 on phone, 2 on tablet, 3 on desktop
  const numCols = width >= 960 ? 3 : width >= 620 ? 2 : 1;

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Video — Postrama";
    }
  }, []);

  const { data: videos = [], isLoading: loadingVideos } = useQuery({
    queryKey: ["video-hub-posts"],
    queryFn: async (): Promise<VideoPostRow[]> => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from("posts")
        .select("id, user_id, title, content, media_urls, thumbnail_url, view_count, created_at")
        .eq("media_type", "video")
        .is("community_id", null)
        .order("created_at", { ascending: false })
        .limit(24);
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

  const { data: clips = [], isLoading: loadingClips } = useQuery({
    queryKey: ["video-hub-clips"],
    queryFn: () => listClips("all"),
  });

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
          paddingBottom: 60,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 1080, gap: 18 }}>
          {/* Top Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/")
                }
                accessibilityLabel="Back"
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

            {/* Upload Video Button with Gold Offset Shadow */}
            <View style={{ position: "relative" }}>
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 2,
                  left: 2,
                  right: -2,
                  bottom: -2,
                  borderRadius: 999,
                  backgroundColor: "#c8a34b",
                }}
              />
              <Pressable
                onPress={() => router.push("/compose")}
                style={({ pressed }) => [
                  {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    borderRadius: 999,
                    backgroundColor: "#fa8231",
                    paddingHorizontal: 15,
                    paddingVertical: 8,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Plus size={15} color="#ffffff" strokeWidth={2.6} />
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                  Upload Video
                </Text>
              </Pressable>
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

          {/* Widescreen Videos Shelf (1 col mobile / 2 col tablet / 3 col desktop) */}
          <View style={{ gap: 12 }}>
            {loadingVideos ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 36 }} />
            ) : videos.length === 0 ? (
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
                  Be the first to share a video on Postrama.
                </Text>
                <Pressable
                  onPress={() => router.push("/compose")}
                  style={{
                    marginTop: 4,
                    borderRadius: 999,
                    backgroundColor: "#fa8231",
                    paddingHorizontal: 18,
                    paddingVertical: 9,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                    Upload your first video ✦
                  </Text>
                </Pressable>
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
                {videos.map((vid) => {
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

          {/* Vertical 9:16 Quick Clips Shelf */}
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
                  Quick Clips
                </Text>
              </View>

              <Pressable onPress={() => router.push("/clips")}>
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#fa8231" }}>
                  See all →
                </Text>
              </Pressable>
            </View>

            {loadingClips ? (
              <ActivityIndicator color="#c8a34b" style={{ paddingVertical: 24 }} />
            ) : clips.length === 0 ? (
              <Pressable
                onPress={() => router.push("/clips")}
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
                  No Quick Clips yet
                </Text>
                <Text style={{ fontSize: 12, color: "#9e9890" }}>
                  Short vertical clips will show up in this shelf.
                </Text>
              </Pressable>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ flexDirection: "row", gap: 12 }}
              >
                {clips.map((clip) => (
                  <Pressable
                    key={clip.id}
                    onPress={() => router.push("/clips")}
                    style={({ pressed }) => [
                      {
                        width: 158,
                        aspectRatio: 9 / 14,
                        borderRadius: 18,
                        overflow: "hidden",
                        backgroundColor: "#131315",
                        borderWidth: 1.2,
                        borderColor: "#2e2c2a",
                        padding: 12,
                        justifyContent: "flex-end",
                        gap: 3,
                      },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text
                      numberOfLines={2}
                      style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}
                    >
                      {clip.title}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: "#c8a34b" }}>
                      {formatViewCount(clip.views)} views
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
