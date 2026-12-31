import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { router } from "expo-router";
import {
  ArrowLeft,
  Eye,
  Gamepad2,
  MapPin,
  Music,
  Radio,
  Terminal,
  Video,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

const GENRES = [
  "All",
  "Gaming",
  "Music",
  "Coding",
  "Art",
  "IRL",
  "Talk",
  "Tech",
  "Fitness",
  "Study",
] as const;

const STUDIO_GENRES = GENRES.slice(1);

type StreamRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string;
  viewer_count: number;
  total_views: number;
  is_active: boolean;
  started_at: string;
  host: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
};

/**
 * Bento Live Hub (combines Concept 4 Bento Live + Concept 1 Spotlight & Genres):
 * - OLED black multi-genre streaming directory
 * - Live count tiles for top genres (Gaming, Music, Coding, IRL)
 * - Working Go Live Studio modal creating real Supabase `live_streams` rooms
 */
export default function LiveDirectoryScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  const { width } = useWindowDimensions();
  const isWide = width >= 720;

  const [selectedGenre, setSelectedGenre] = useState<string>("All");
  const [studioOpen, setStudioOpen] = useState(false);
  const [streamTitle, setStreamTitle] = useState("");
  const [streamDesc, setStreamDesc] = useState("");
  const [streamGenre, setStreamGenre] = useState<string>("Gaming");
  const [starting, setStarting] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Live — Postrama";
    }
  }, []);

  const { data: allStreams = [], isLoading } = useQuery({
    queryKey: ["live-streams-bento"],
    queryFn: async (): Promise<StreamRow[]> => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from("live_streams")
        .select(
          "id, user_id, title, description, category, viewer_count, total_views, is_active, started_at"
        )
        .order("is_active", { ascending: false })
        .order("started_at", { ascending: false })
        .limit(50);
      if (error || !data) return [];

      const userIds = Array.from(new Set(data.map((r) => r.user_id).filter(Boolean)));
      const profMap = new Map<
        string,
        { username: string; display_name: string; avatar_url: string | null }
      >();
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from("public_profiles")
          .select("id, username, display_name, avatar_url")
          .in("id", userIds);
        (profs ?? []).forEach((p) => {
          if (p.id) {
            profMap.set(p.id, {
              username: p.username ?? "member",
              display_name: p.display_name ?? p.username ?? "Member",
              avatar_url: p.avatar_url ?? null,
            });
          }
        });
      }

      return data.map((r) => ({
        id: r.id,
        user_id: r.user_id,
        title: r.title ?? "Untitled stream",
        description: r.description ?? null,
        category: r.category ?? "IRL",
        viewer_count: r.viewer_count ?? 0,
        total_views: r.total_views ?? 0,
        is_active: Boolean(r.is_active),
        started_at: r.started_at ?? new Date().toISOString(),
        host: profMap.get(r.user_id) ?? {
          username: "host",
          display_name: "Creator",
          avatar_url: null,
        },
      }));
    },
    refetchInterval: 15000,
  });

  const activeStreams = useMemo(
    () => allStreams.filter((s) => s.is_active),
    [allStreams]
  );

  const filteredStreams = useMemo(() => {
    if (selectedGenre === "All") return allStreams;
    const g = selectedGenre.toLowerCase();
    return allStreams.filter((s) => s.category.toLowerCase() === g);
  }, [allStreams, selectedGenre]);

  const featured = activeStreams[0] ?? allStreams[0] ?? null;

  const liveCountFor = (genre: string) =>
    activeStreams.filter((s) => s.category.toLowerCase() === genre.toLowerCase()).length;

  const openGoLiveStudio = () => {
    if (!isAuthenticated || !userId) {
      router.push({ pathname: "/auth", params: { next: "/live" } });
      return;
    }
    setStudioError(null);
    setStudioOpen(true);
  };

  const handleStartStream = async () => {
    if (!supabase || !userId) return;
    if (!streamTitle.trim()) {
      setStudioError("Give your live stream a title first.");
      return;
    }
    setStarting(true);
    setStudioError(null);
    try {
      const { data, error } = await supabase
        .from("live_streams")
        .insert({
          user_id: userId,
          title: streamTitle.trim(),
          description: streamDesc.trim() || null,
          category: streamGenre,
          is_active: true,
          viewer_count: 1,
          total_views: 1,
          started_at: new Date().toISOString(),
          last_heartbeat_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (error || !data?.id) throw error ?? new Error("Could not create stream.");

      setStudioOpen(false);
      setStreamTitle("");
      setStreamDesc("");
      await queryClient.invalidateQueries({ queryKey: ["live-streams-bento"] });
      router.push({
        pathname: "/live/[streamId]",
        params: { streamId: data.id },
      });
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : "Could not start stream.");
    } finally {
      setStarting(false);
    }
  };

  const featuredGenreTiles = [
    { name: "Gaming", Icon: Gamepad2, color: "#fa8231" },
    { name: "Music", Icon: Music, color: "#c8a34b" },
    { name: "Coding", Icon: Terminal, color: "#6ee7b7" },
    { name: "IRL", Icon: MapPin, color: "#60a5fa" },
  ];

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
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 64,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 1020, gap: 16 }}>
          {/* Header */}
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
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: "#131315",
                  borderWidth: 1.3,
                  borderColor: "#2e2c2a",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowLeft size={18} color="#f5f0e6" />
              </Pressable>
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <Radio size={18} color="#ef4444" />
                  <Text
                    style={{
                      fontSize: 21,
                      fontWeight: "900",
                      color: "#f5f0e6",
                      letterSpacing: -0.3,
                    }}
                  >
                    Live
                  </Text>
                </View>
                <Svg width={44} height={6} viewBox="0 0 44 6">
                  <Path
                    d="M1 3 Q6 0 11 3 T22 3 T33 3 T43 3"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
            </View>

            <Pressable
              onPress={openGoLiveStudio}
              style={({ pressed }) => [
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 16,
                  paddingVertical: 9,
                },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Video size={14} color="#ffffff" />
              <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                Go Live
              </Text>
            </Pressable>
          </View>

          {/* Bento Live Top Row */}
          <View style={{ flexDirection: isWide ? "row" : "column", gap: 12 }}>
            {/* Spotlight Stage Tile */}
            <Pressable
              onPress={() => {
                if (featured) {
                  router.push({
                    pathname: "/live/[streamId]",
                    params: { streamId: featured.id },
                  });
                } else {
                  openGoLiveStudio();
                }
              }}
              style={{
                flex: 1.4,
                minHeight: 196,
                borderRadius: 22,
                borderWidth: 1.4,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                padding: 18,
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    backgroundColor: featured?.is_active ? "#ef4444" : "#262523",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                  }}
                >
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: featured?.is_active ? "#ffffff" : "#9e9890",
                    }}
                  />
                  <Text style={{ fontSize: 10.5, fontWeight: "900", color: "#ffffff" }}>
                    {featured?.is_active ? "LIVE NOW" : "STAGE READY"}
                  </Text>
                </View>

                {featured ? (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      borderRadius: 999,
                      backgroundColor: "rgba(0,0,0,0.7)",
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                    }}
                  >
                    <Eye size={12} color="#ffffff" />
                    <Text style={{ fontSize: 11, fontWeight: "800", color: "#ffffff" }}>
                      {featured.is_active ? featured.viewer_count : featured.total_views}
                    </Text>
                  </View>
                ) : null}
              </View>

              {featured ? (
                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: 20, fontWeight: "900", color: "#ffffff" }}>
                    {featured.title}
                  </Text>
                  <Text style={{ fontSize: 12.5, color: "#c8a34b", fontWeight: "700" }}>
                    @{featured.host.username} · {featured.category} ·{" "}
                    {formatRelativeTime(featured.started_at)}
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 20, fontWeight: "900", color: "#ffffff" }}>
                    No one is live yet
                  </Text>
                  <Text style={{ fontSize: 13, color: "#9e9890", lineHeight: 19 }}>
                    Be the first creator on stage today — Gaming, Music, Coding, Art, IRL, or Talk Shows.
                  </Text>
                </View>
              )}
            </Pressable>

            {/* Right Column: Go Live Studio + Live Stats */}
            <View style={{ flex: 1, gap: 12 }}>
              <Pressable
                onPress={openGoLiveStudio}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    borderRadius: 20,
                    borderWidth: 1.4,
                    borderColor: "rgba(250,130,49,0.5)",
                    backgroundColor: "rgba(250,130,49,0.1)",
                    padding: 16,
                    justifyContent: "space-between",
                    gap: 8,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#fa8231", letterSpacing: 0.7 }}>
                  CREATOR STUDIO
                </Text>
                <View>
                  <Text style={{ fontSize: 18, fontWeight: "900", color: "#ffffff" }}>
                    Go Live Now ✦
                  </Text>
                  <Text style={{ fontSize: 12, color: "#d6d0c6", marginTop: 2 }}>
                    Pick a genre, turn on your camera & chat live.
                  </Text>
                </View>
              </Pressable>

              <View
                style={{
                  borderRadius: 18,
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                  backgroundColor: "#131315",
                  padding: 14,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <View>
                  <Text style={{ fontSize: 10, fontWeight: "800", color: "#9e9890", letterSpacing: 0.6 }}>
                    ACTIVE STREAMS
                  </Text>
                  <Text style={{ fontSize: 22, fontWeight: "900", color: "#ef4444" }}>
                    {activeStreams.length} live
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 10, fontWeight: "800", color: "#9e9890", letterSpacing: 0.6 }}>
                    REPLAYS
                  </Text>
                  <Text style={{ fontSize: 22, fontWeight: "900", color: "#c8a34b" }}>
                    {Math.max(0, allStreams.length - activeStreams.length)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* 4 Bento Genre Tiles */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {featuredGenreTiles.map(({ name, Icon, color }) => {
              const count = liveCountFor(name);
              const active = selectedGenre === name;
              return (
                <Pressable
                  key={name}
                  onPress={() => setSelectedGenre(active ? "All" : name)}
                  style={{
                    flexGrow: 1,
                    minWidth: 120,
                    borderRadius: 16,
                    borderWidth: 1.2,
                    borderColor: active ? color : "#2e2c2a",
                    backgroundColor: active ? `${color}1A` : "#131315",
                    padding: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <Icon size={18} color={color} />
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: "800", color: "#f5f0e6" }}>
                      {name}
                    </Text>
                    <Text style={{ fontSize: 10.5, fontWeight: "700", color }}>
                      {count} live
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* All Genre Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexDirection: "row", gap: 7 }}
          >
            {GENRES.map((g) => {
              const active = selectedGenre === g;
              return (
                <Pressable
                  key={g}
                  onPress={() => setSelectedGenre(g)}
                  style={{
                    borderRadius: 999,
                    borderWidth: 1.2,
                    borderColor: active ? "#fa8231" : "#2e2c2a",
                    backgroundColor: active ? "rgba(250,130,49,0.16)" : "#131315",
                    paddingHorizontal: 13,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: active ? "800" : "600",
                      color: active ? "#fa8231" : "#c8c2b8",
                    }}
                  >
                    {g}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Streams Grid */}
          {isLoading ? (
            <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
          ) : filteredStreams.length === 0 ? (
            <View
              style={{
                borderRadius: 20,
                borderWidth: 1.3,
                borderStyle: "dashed",
                borderColor: "#2e2c2a",
                backgroundColor: "#0e0e10",
                padding: 40,
                alignItems: "center",
                gap: 8,
              }}
            >
              <Radio size={26} color="#9e9890" />
              <Text style={{ fontSize: 14.5, fontWeight: "800", color: "#f5f0e6" }}>
                No streams in {selectedGenre}
              </Text>
              <Pressable
                onPress={openGoLiveStudio}
                style={{
                  marginTop: 4,
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 18,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                  Start the first stream ✦
                </Text>
              </Pressable>
            </View>
          ) : (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: isWide ? "space-between" : "flex-start",
                rowGap: 14,
              }}
            >
              {filteredStreams.map((stream) => (
                <Pressable
                  key={stream.id}
                  onPress={() =>
                    router.push({
                      pathname: "/live/[streamId]",
                      params: { streamId: stream.id },
                    })
                  }
                  style={({ pressed }) => [
                    {
                      width: isWide ? "48.6%" : "100%",
                      borderRadius: 18,
                      borderWidth: 1.2,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      overflow: "hidden",
                    },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View
                    style={{
                      height: 140,
                      backgroundColor: "#0a0a0b",
                      alignItems: "center",
                      justifyContent: "center",
                      position: "relative",
                    }}
                  >
                    <Radio
                      size={32}
                      color={stream.is_active ? "#ef4444" : "#52525b"}
                    />
                    <View
                      style={{
                        position: "absolute",
                        top: 10,
                        left: 10,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                        borderRadius: 999,
                        backgroundColor: stream.is_active ? "#ef4444" : "rgba(0,0,0,0.75)",
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: "900", color: "#ffffff" }}>
                        {stream.is_active ? "LIVE" : "REPLAY"}
                      </Text>
                    </View>
                    <View
                      style={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                        borderRadius: 999,
                        backgroundColor: "rgba(0,0,0,0.75)",
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                      }}
                    >
                      <Eye size={11} color="#ffffff" />
                      <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#ffffff" }}>
                        {stream.is_active ? stream.viewer_count : stream.total_views}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      padding: 12,
                    }}
                  >
                    <Avatar
                      size="sm"
                      src={stream.host.avatar_url}
                      fallback={stream.host.display_name}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 14, fontWeight: "800", color: "#ffffff" }}
                      >
                        {stream.title}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                        @{stream.host.username} · {stream.category} ·{" "}
                        {formatRelativeTime(stream.started_at)}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Go Live Studio Modal */}
      <Modal
        visible={studioOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStudioOpen(false)}
      >
        <Pressable
          onPress={() => setStudioOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.78)",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              borderRadius: 22,
              borderWidth: 1.4,
              borderColor: "#c8a34b",
              backgroundColor: "#131315",
              padding: 18,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <Radio size={17} color="#ef4444" />
                <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                  Go Live Studio
                </Text>
              </View>
              <Pressable onPress={() => setStudioOpen(false)} hitSlop={8}>
                <X size={17} color="#9e9890" />
              </Pressable>
            </View>

            {studioError ? (
              <Text style={{ fontSize: 12, color: "#fca5a5", fontWeight: "600" }}>
                {studioError}
              </Text>
            ) : null}

            <TextInput
              value={streamTitle}
              onChangeText={setStreamTitle}
              placeholder="Stream title..."
              placeholderTextColor="#6e6a64"
              style={{
                borderRadius: 12,
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                backgroundColor: "#0a0a0b",
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 16,
                color: "#f5f0e6",
              }}
            />

            <TextInput
              value={streamDesc}
              onChangeText={setStreamDesc}
              placeholder="Short description (optional)"
              placeholderTextColor="#6e6a64"
              multiline
              style={{
                minHeight: 68,
                borderRadius: 12,
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                backgroundColor: "#0a0a0b",
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 16,
                color: "#f5f0e6",
              }}
            />

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: "800", color: "#9e9890", letterSpacing: 0.6 }}>
                GENRE
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {STUDIO_GENRES.map((g) => {
                  const active = streamGenre === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => setStreamGenre(g)}
                      style={{
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: active ? "#fa8231" : "#2e2c2a",
                        backgroundColor: active ? "rgba(250,130,49,0.18)" : "#0a0a0b",
                        paddingHorizontal: 11,
                        paddingVertical: 5,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: active ? "800" : "600",
                          color: active ? "#fa8231" : "#c8c2b8",
                        }}
                      >
                        {g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              onPress={() => void handleStartStream()}
              disabled={starting}
              style={{
                borderRadius: 999,
                backgroundColor: "#fa8231",
                paddingVertical: 12,
                alignItems: "center",
                marginTop: 4,
              }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#ffffff" }}>
                {starting ? "Starting..." : "Start Live Stream ●"}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
