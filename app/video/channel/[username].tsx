import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  Clapperboard,
  Film,
  ListVideo,
  Settings,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Avatar } from "@/components/ui/Avatar";
import { AutoPreviewVideo } from "@/components/video/AutoPreviewVideo";
import { VideoBottomNav } from "@/components/video/VideoBottomNav";
import { supabase } from "@/integrations/supabase/client";
import { toggleFollowUser } from "@/lib/data/postRepository";
import { fetchUserPlaylists } from "@/lib/data/videoPlaylists";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime, formatViewCount } from "@/lib/utils/postMetrics";

type ChannelTab = "videos" | "clips" | "playlists";

type ChannelVideo = {
  id: string;
  title: string | null;
  content: string;
  media_urls: string[] | null;
  thumbnail_url: string | null;
  view_count: number;
  created_at: string;
};

/**
 * Dedicated YouTube-style Public Video Channel page (/video/channel/[username]).
 * Distinct from the main platform profile (/profile/[username]).
 */
export default function VideoChannelScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const { width } = useWindowDimensions();
  const numCols = width >= 960 ? 3 : width >= 620 ? 2 : 1;

  const [tab, setTab] = useState<ChannelTab>("videos");
  const [followLoading, setFollowLoading] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerDelta, setFollowerDelta] = useState(0);

  const cleanUsername = (username ?? "").replace(/^@/, "").trim();

  const { data: channelProfile, isLoading: loadingProfile } = useQuery({
    queryKey: ["video-channel-profile", cleanUsername],
    queryFn: async () => {
      if (!supabase || !cleanUsername) return null;
      const { data } = await supabase
        .from("public_profiles")
        .select("id, username, display_name, avatar_url, bio")
        .ilike("username", cleanUsername)
        .maybeSingle();
      return data ?? null;
    },
    enabled: Boolean(cleanUsername),
  });

  const channelUserId = channelProfile?.id ?? "";
  const isOwnChannel = Boolean(currentUserId && channelUserId === currentUserId);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = channelProfile?.display_name
        ? `${channelProfile.display_name} — Video Channel`
        : `@${cleanUsername} — Video Channel`;
    }
  }, [channelProfile?.display_name, cleanUsername]);

  // Follower count
  const { data: baseFollowerCount = 0 } = useQuery({
    queryKey: ["video-channel-followers", channelUserId],
    queryFn: async () => {
      if (!supabase || !channelUserId) return 0;
      const { count } = await supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("following_id", channelUserId);
      return count ?? 0;
    },
    enabled: Boolean(channelUserId),
  });

  // Check if current viewer follows this channel
  useEffect(() => {
    if (!supabase || !currentUserId || !channelUserId || isOwnChannel) return;
    let active = true;
    void supabase
      .from("follows")
      .select("id")
      .eq("follower_id", currentUserId)
      .eq("following_id", channelUserId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setIsFollowing(Boolean(data));
      });
    return () => {
      active = false;
    };
  }, [currentUserId, channelUserId, isOwnChannel]);

  // Fetch all public videos by this channel
  const { data: allVideos = [], isLoading: loadingVideos } = useQuery({
    queryKey: ["video-channel-public-videos", channelUserId],
    queryFn: async (): Promise<ChannelVideo[]> => {
      if (!supabase || !channelUserId) return [];
      const { data, error } = await supabase
        .from("posts")
        .select("id, title, content, media_urls, thumbnail_url, view_count, created_at")
        .eq("user_id", channelUserId)
        .eq("media_type", "video")
        .is("community_id", null)
        .order("created_at", { ascending: false })
        .limit(60);
      if (error || !data) return [];
      return data.map((row) => ({
        id: row.id,
        title: row.title ?? null,
        content: row.content ?? "",
        media_urls: Array.isArray(row.media_urls) ? (row.media_urls as string[]) : null,
        thumbnail_url: row.thumbnail_url ?? null,
        view_count: row.view_count ?? 0,
        created_at: row.created_at,
      }));
    },
    enabled: Boolean(channelUserId),
  });

  // Fetch playlists for this channel
  const { data: playlists = [], isLoading: loadingPlaylists } = useQuery({
    queryKey: ["video-channel-playlists", channelUserId],
    queryFn: () => fetchUserPlaylists(channelUserId),
    enabled: Boolean(channelUserId),
  });

  const isClip = (v: ChannelVideo) => /#shorts?\b|#reels?\b/i.test(v.content);
  const videos = useMemo(() => allVideos.filter((v) => !isClip(v)), [allVideos]);
  const clips = useMemo(() => allVideos.filter((v) => isClip(v)), [allVideos]);

  const handleFollow = async () => {
    if (!channelUserId) return;
    if (!isAuthenticated) {
      router.push({
        pathname: "/auth",
        params: { next: `/video/channel/${cleanUsername}` },
      });
      return;
    }
    const prev = isFollowing;
    setIsFollowing(!prev);
    setFollowerDelta((d) => d + (!prev ? 1 : -1));
    setFollowLoading(true);
    try {
      const next = await toggleFollowUser(channelUserId, currentUserId, prev);
      setIsFollowing(next);
    } catch {
      setIsFollowing(prev);
      setFollowerDelta((d) => d + (prev ? 1 : -1));
    } finally {
      setFollowLoading(false);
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
          paddingBottom: 28,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 1020, gap: 18 }}>
          {/* Top Back Bar */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/video" as never)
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
            <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#9e9890" }}>
              Video Channel
            </Text>
          </View>

          {loadingProfile ? (
            <ActivityIndicator color="#fa8231" style={{ paddingVertical: 60 }} />
          ) : !channelProfile ? (
            <View
              style={{
                borderRadius: 22,
                borderWidth: 1.3,
                borderStyle: "dashed",
                borderColor: "#2e2c2a",
                backgroundColor: "#0e0e10",
                padding: 40,
                alignItems: "center",
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
                Channel not found
              </Text>
              <Pressable
                onPress={() => router.replace("/video" as never)}
                style={{
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 18,
                  paddingVertical: 8,
                  marginTop: 4,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
                  Back to Videos
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Channel Header Card */}
              <View style={{ position: "relative" }}>
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: 4,
                    left: 4,
                    right: -4,
                    bottom: -4,
                    borderRadius: 24,
                    backgroundColor: "#c8a34b",
                  }}
                />
                <View
                  style={{
                    borderRadius: 22,
                    borderWidth: 1.5,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    padding: 18,
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 14,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flex: 1 }}>
                    <Avatar
                      size="lg"
                      sizePx={68}
                      src={channelProfile.avatar_url}
                      fallback={channelProfile.display_name || cleanUsername}
                    />
                    <View style={{ flex: 1, minWidth: 160, gap: 3 }}>
                      <Text style={{ fontSize: 21, fontWeight: "900", color: "#ffffff" }}>
                        {channelProfile.display_name || cleanUsername}
                      </Text>
                      <Text style={{ fontSize: 12.5, color: "#9e9890" }}>
                        @{channelProfile.username} ·{" "}
                        {Math.max(0, baseFollowerCount + followerDelta)} followers ·{" "}
                        {videos.length} videos
                      </Text>
                      <Svg width={68} height={5} viewBox="0 0 68 5" style={{ marginTop: 2 }}>
                        <Path
                          d="M1 2.5 Q9 0 17 2.5 T34 2.5 T51 2.5 T67 2.5"
                          fill="none"
                          stroke="#fa8231"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                        />
                      </Svg>
                    </View>
                  </View>

                  {isOwnChannel ? (
                    <Pressable
                      onPress={() => router.push("/video/settings" as never)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        borderRadius: 999,
                        borderWidth: 1.2,
                        borderColor: "#c8a34b",
                        backgroundColor: "rgba(200,163,75,0.14)",
                        paddingHorizontal: 16,
                        paddingVertical: 9,
                      }}
                    >
                      <Settings size={14} color="#c8a34b" />
                      <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#c8a34b" }}>
                        Manage Channel
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => void handleFollow()}
                      disabled={followLoading}
                      style={{
                        borderRadius: 999,
                        backgroundColor: isFollowing ? "#0a0a0b" : "#fa8231",
                        borderWidth: isFollowing ? 1.2 : 0,
                        borderColor: "#2e2c2a",
                        paddingHorizontal: 20,
                        paddingVertical: 10,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
                        {isFollowing ? "Following" : "Follow"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Channel Tabs */}
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(
                  [
                    { id: "videos", label: "Videos", Icon: Film },
                    { id: "clips", label: "Clips", Icon: Clapperboard },
                    { id: "playlists", label: "Playlists", Icon: ListVideo },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = tab === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setTab(id)}
                      style={{
                        flex: 1,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        borderRadius: 999,
                        paddingVertical: 9,
                        backgroundColor: active
                          ? "rgba(250,130,49,0.16)"
                          : "#131315",
                        borderWidth: 1.2,
                        borderColor: active ? "#fa8231" : "#2e2c2a",
                      }}
                    >
                      <Icon size={14} color={active ? "#fa8231" : "#9e9890"} />
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: active ? "800" : "600",
                          color: active ? "#fa8231" : "#f5f0e6",
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Tab Content */}
              {tab === "playlists" ? (
                loadingPlaylists ? (
                  <ActivityIndicator color="#c8a34b" style={{ paddingVertical: 32 }} />
                ) : playlists.length === 0 ? (
                  <View
                    style={{
                      borderRadius: 20,
                      borderWidth: 1.3,
                      borderStyle: "dashed",
                      borderColor: "#2e2c2a",
                      backgroundColor: "#0e0e10",
                      padding: 36,
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <ListVideo size={26} color="#c8a34b" />
                    <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
                      No playlists yet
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
                    {playlists.map((pl) => (
                      <View
                        key={pl.id}
                        style={[
                          cardWidthStyle,
                          {
                            borderRadius: 16,
                            borderWidth: 1.2,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#131315",
                            overflow: "hidden",
                          },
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
                          {pl.coverUrl ? (
                            <Image
                              source={{ uri: pl.coverUrl }}
                              style={{ width: "100%", height: "100%" }}
                              resizeMode="cover"
                            />
                          ) : (
                            <ListVideo size={28} color="#c8a34b" />
                          )}
                          <View
                            style={{
                              position: "absolute",
                              right: 8,
                              bottom: 8,
                              borderRadius: 8,
                              backgroundColor: "rgba(0,0,0,0.78)",
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: "800", color: "#ffffff" }}>
                              {pl.videoCount} {pl.videoCount === 1 ? "video" : "videos"}
                            </Text>
                          </View>
                        </View>
                        <View style={{ padding: 11, gap: 2 }}>
                          <Text
                            numberOfLines={1}
                            style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}
                          >
                            {pl.title}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )
              ) : loadingVideos ? (
                <ActivityIndicator color="#fa8231" style={{ paddingVertical: 32 }} />
              ) : (tab === "videos" ? videos : clips).length === 0 ? (
                <View
                  style={{
                    borderRadius: 20,
                    borderWidth: 1.3,
                    borderStyle: "dashed",
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0e0e10",
                    padding: 36,
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
                    No {tab} uploaded yet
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
                  {(tab === "videos" ? videos : clips).map((vid) => (
                    <Pressable
                      key={vid.id}
                      onPress={() =>
                        router.push({
                          pathname: "/video/[videoId]" as never,
                          params: { videoId: vid.id },
                        } as never)
                      }
                      style={({ pressed }) => [
                        cardWidthStyle,
                        { gap: 7 },
                        pressed && { opacity: 0.84 },
                      ]}
                    >
                      <AutoPreviewVideo
                        thumbnailUrl={vid.thumbnail_url}
                        videoUrl={vid.media_urls?.[0] ?? null}
                        aspectRatio={tab === "clips" ? 9 / 14 : 16 / 9}
                        borderRadius={16}
                      />
                      <Text
                        numberOfLines={2}
                        style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}
                      >
                        {vid.title || vid.content.slice(0, 60) || "Untitled"}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                        {formatViewCount(vid.view_count)} views · {formatRelativeTime(vid.created_at)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <VideoBottomNav active="videos" />
    </SafeAreaView>
  );
}
