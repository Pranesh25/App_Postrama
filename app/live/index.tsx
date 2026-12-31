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
import { ArrowLeft, Eye, Radio, Video, X } from "lucide-react-native";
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
/** Streams with no heartbeat for 45+ seconds are automatically treated as ended (no ghost LIVE cards!). */
const STALE_STREAM_MS = 45_000;

type StreamRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string;
  viewer_count: number;
  total_views: number;
  is_active: boolean;
  is_truly_live: boolean;
  started_at: string;
  last_heartbeat_at: string | null;
  host: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
};

/**
 * Concept 1 — Neon Stage:
 * - Spotlight Featured Live hero banner at top
 * - Multi-genre filter chips
 * - Automatic 45s heartbeat staleness filter so abruptly closed streams never linger as ghost LIVE cards
 * - Widescreen stream grid + Go Live Studio modal
 */
export default function LiveDirectoryScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  const { width } = useWindowDimensions();
  const numCols = width >= 960 ? 3 : width >= 620 ? 2 : 1;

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
    queryKey: ["live-streams-neon"],
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<StreamRow[]> => {
      if (!supabase) return [];
      const cutoffIso = new Date(Date.now() - STALE_STREAM_MS).toISOString();
      const { data, error } = await supabase
        .from("live_streams")
        .select(
          "id, user_id, title, description, category, viewer_count, total_views, is_active, started_at, last_heartbeat_at"
        )
        .eq("is_active", true)
        .gte("last_heartbeat_at", cutoffIso)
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

      const nowMs = Date.now();
      return data
        .map((r) => {
          const hb = r.last_heartbeat_at || r.started_at;
          const hbMs = hb ? new Date(hb).getTime() : 0;
          const fresh = hbMs > 0 && nowMs - hbMs <= STALE_STREAM_MS;
          return {
            id: r.id,
            user_id: r.user_id,
            title: r.title ?? "Untitled stream",
            description: r.description ?? null,
            category: r.category ?? "IRL",
            viewer_count: r.viewer_count ?? 0,
            total_views: r.total_views ?? 0,
            is_active: Boolean(r.is_active),
            is_truly_live: Boolean(r.is_active) && fresh,
            started_at: r.started_at ?? new Date().toISOString(),
            last_heartbeat_at: r.last_heartbeat_at ?? null,
            host: profMap.get(r.user_id) ?? {
              username: "host",
              display_name: "Creator",
              avatar_url: null,
            },
          };
        })
        .filter((s) => s.is_truly_live);
    },
    refetchInterval: 10000,
  });

  // Instant Supabase Realtime sync: streams appear & disappear with ZERO refresh!
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel("live-streams-directory")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_streams" },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["live-streams-neon"] });
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [queryClient]);

  const liveNow = useMemo(
    () => allStreams.filter((s) => s.is_truly_live),
    [allStreams]
  );

  const filteredStreams = useMemo(() => {
    const base =
      selectedGenre === "All"
        ? allStreams
        : allStreams.filter(
            (s) => s.category.toLowerCase() === selectedGenre.toLowerCase()
          );
    return base.sort((a, b) => Number(b.is_truly_live) - Number(a.is_truly_live));
  }, [allStreams, selectedGenre]);

  const featured = liveNow[0] ?? filteredStreams[0] ?? null;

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
      const nowIso = new Date().toISOString();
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
          started_at: nowIso,
          last_heartbeat_at: nowIso,
        })
        .select("id")
        .single();
      if (error || !data?.id) throw error ?? new Error("Could not create stream.");

      setStudioOpen(false);
      setStreamTitle("");
      setStreamDesc("");
      await queryClient.invalidateQueries({ queryKey: ["live-streams-neon"] });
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
        <View style={{ width: "100%", maxWidth: 1060, gap: 16 }}>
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

          {/* Concept 1: Spotlight Featured Hero Banner */}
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
            style={({ pressed }) => [
              {
                minHeight: 220,
                borderRadius: 24,
                borderWidth: 1.4,
                borderColor: featured?.is_truly_live
                  ? "rgba(250,130,49,0.55)"
                  : "#2e2c2a",
                backgroundColor: "#131315",
                padding: 22,
                justifyContent: "space-between",
                gap: 16,
              },
              pressed && { opacity: 0.9 },
            ]}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  backgroundColor: featured?.is_truly_live ? "#ef4444" : "#262523",
                  paddingHorizontal: 11,
                  paddingVertical: 4,
                }}
              >
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: featured?.is_truly_live ? "#ffffff" : "#9e9890",
                  }}
                />
                <Text style={{ fontSize: 11, fontWeight: "900", color: "#ffffff", letterSpacing: 0.5 }}>
                  {featured?.is_truly_live ? "LIVE SPOTLIGHT" : "NEON STAGE"}
                </Text>
              </View>

              {featured ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    borderRadius: 999,
                    backgroundColor: "rgba(0,0,0,0.75)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.16)",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                  }}
                >
                  <Eye size={13} color="#ffffff" />
                  <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#ffffff" }}>
                    {featured.is_truly_live ? featured.viewer_count : featured.total_views}
                  </Text>
                </View>
              ) : (
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#c8a34b" }}>
                  {liveNow.length} live right now
                </Text>
              )}
            </View>

            {featured ? (
              <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <View style={{ flex: 1, minWidth: 200, gap: 6 }}>
                  <Text style={{ fontSize: 24, fontWeight: "900", color: "#ffffff", letterSpacing: -0.3 }}>
                    {featured.title}
                  </Text>
                  <Text style={{ fontSize: 13, color: "#d6d0c6" }}>
                    @{featured.host.username} · {featured.category} ·{" "}
                    {formatRelativeTime(featured.started_at)}
                  </Text>
                </View>

                <View
                  style={{
                    borderRadius: 999,
                    backgroundColor: featured.is_truly_live ? "#fa8231" : "#262523",
                    paddingHorizontal: 18,
                    paddingVertical: 9,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                    {featured.is_truly_live ? "Watch Live →" : "Open Room →"}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <View style={{ flex: 1, minWidth: 220, gap: 6 }}>
                  <Text style={{ fontSize: 24, fontWeight: "900", color: "#ffffff", letterSpacing: -0.3 }}>
                    Your stage is waiting
                  </Text>
                  <Text style={{ fontSize: 13.5, color: "#9e9890", lineHeight: 20 }}>
                    Stream Gaming, Music, Coding, Art, IRL, or Talk Shows live with real-time chat.
                  </Text>
                </View>

                <View
                  style={{
                    borderRadius: 999,
                    backgroundColor: "#fa8231",
                    paddingHorizontal: 20,
                    paddingVertical: 10,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
                    Start Streaming ●
                  </Text>
                </View>
              </View>
            )}
          </Pressable>

          {/* Genre Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexDirection: "row", gap: 8 }}
          >
            {GENRES.map((g) => {
              const active = selectedGenre === g;
              const count =
                g === "All"
                  ? liveNow.length
                  : liveNow.filter(
                      (s) => s.category.toLowerCase() === g.toLowerCase()
                    ).length;
              return (
                <Pressable
                  key={g}
                  onPress={() => setSelectedGenre(g)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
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
                  {count > 0 ? (
                    <Text style={{ fontSize: 10.5, fontWeight: "900", color: "#ef4444" }}>
                      {count}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Live Stream Cards Grid */}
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
                padding: 44,
                alignItems: "center",
                gap: 8,
              }}
            >
              <Radio size={26} color="#9e9890" />
              <Text style={{ fontSize: 14.5, fontWeight: "800", color: "#f5f0e6" }}>
                No streams in {selectedGenre}
              </Text>
              <Text style={{ fontSize: 12.5, color: "#9e9890" }}>
                Streams disappear automatically if a creator disconnects.
              </Text>
            </View>
          ) : (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: numCols === 1 ? "flex-start" : "space-between",
                rowGap: 16,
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
                    cardWidthStyle,
                    {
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
                      width: "100%",
                      aspectRatio: 16 / 9,
                      backgroundColor: "#0a0a0b",
                      alignItems: "center",
                      justifyContent: "center",
                      position: "relative",
                    }}
                  >
                    <Radio
                      size={32}
                      color={stream.is_truly_live ? "#ef4444" : "#52525b"}
                    />
                    <View
                      style={{
                        position: "absolute",
                        top: 10,
                        left: 10,
                        borderRadius: 999,
                        backgroundColor: stream.is_truly_live
                          ? "#ef4444"
                          : "rgba(0,0,0,0.75)",
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: "900", color: "#ffffff" }}>
                        {stream.is_truly_live ? "LIVE" : "REPLAY"}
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
                        {stream.is_truly_live ? stream.viewer_count : stream.total_views}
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
                        style={{ fontSize: 13.5, fontWeight: "800", color: "#ffffff" }}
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
