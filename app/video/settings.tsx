import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  BarChart3,
  Check,
  Clapperboard,
  Film,
  ListVideo,
  Pencil,
  Trash2,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { Avatar } from "@/components/ui/Avatar";
import { VideoBottomNav } from "@/components/video/VideoBottomNav";
import { supabase } from "@/integrations/supabase/client";
import { updateUserProfile } from "@/lib/data/postRepository";
import { fetchChannelWatchAnalytics } from "@/lib/data/videoAnalytics";
import {
  createPlaylist,
  deletePlaylist,
  fetchUserPlaylists,
} from "@/lib/data/videoPlaylists";
import { useAuth } from "@/providers/AuthProvider";
import { formatViewCount } from "@/lib/utils/postMetrics";

type ChannelTab = "videos" | "reels" | "playlists";

type ChannelVideoItem = {
  id: string;
  title: string | null;
  content: string;
  media_urls: string[] | null;
  thumbnail_url: string | null;
  view_count: number;
  likes_count: number;
  comments_count: number;
  created_at: string;
};

function formatWatchDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function RetentionCurve({ points }: { points: number[] }) {
  const w = 280;
  const h = 76;
  const padX = 8;
  const padY = 10;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const coords = points.map((pct, i) => {
    const x = padX + (i / Math.max(1, points.length - 1)) * plotW;
    const y = padY + (1 - Math.max(0, Math.min(100, pct)) / 100) * plotH;
    return { x, y, pct };
  });

  const lineD = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");
  const areaD = `${lineD} L${(padX + plotW).toFixed(1)},${(padY + plotH).toFixed(1)} L${padX.toFixed(1)},${(padY + plotH).toFixed(1)} Z`;

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#9e9890" }}>
          Audience Retention
        </Text>
        <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#c8a34b" }}>
          0% → 100%
        </Text>
      </View>
      <View
        style={{
          borderRadius: 12,
          backgroundColor: "#0a0a0b",
          borderWidth: 1,
          borderColor: "#262523",
          paddingVertical: 6,
          alignItems: "center",
        }}
      >
        <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
          <Path d={areaD} fill="rgba(250,130,49,0.16)" />
          <Path
            d={lineD}
            fill="none"
            stroke="#fa8231"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {coords.map((pt, idx) => (
            <Circle key={idx} cx={pt.x} cy={pt.y} r={2.3} fill="#c8a34b" />
          ))}
        </Svg>
      </View>
    </View>
  );
}

/**
 * Channel & Video Settings page (YouTube-style):
 * - View / Edit Channel Name (handle synced directly with main profile @handle)
 * - Live Whole-Channel Analytics + per-video Analytics toggle
 * - Tabs: Videos | Reels | Playlists
 */
export default function VideoSettingsScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, refreshUser } = useAuth();
  const userId = user?.id ?? "";

  const [tab, setTab] = useState<ChannelTab>("videos");
  const [editingChannel, setEditingChannel] = useState(false);
  const [channelName, setChannelName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [selectedVideoStats, setSelectedVideoStats] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState("");
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Channel — Postrama";
    }
  }, []);

  useEffect(() => {
    if (user?.profile?.display_name) {
      setChannelName(user.profile.display_name);
    }
  }, [user?.profile?.display_name]);

  const { data: channelPosts = [], isLoading } = useQuery({
    queryKey: ["video-channel-posts", userId],
    queryFn: async (): Promise<ChannelVideoItem[]> => {
      if (!supabase || !userId) return [];
      const { data, error } = await supabase
        .from("posts")
        .select("id, title, content, media_urls, thumbnail_url, view_count, created_at, likes(id), comments(id)")
        .eq("user_id", userId)
        .eq("media_type", "video")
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
        likes_count: Array.isArray(row.likes) ? row.likes.length : 0,
        comments_count: Array.isArray(row.comments) ? row.comments.length : 0,
        created_at: row.created_at,
      }));
    },
    enabled: Boolean(userId),
  });

  const postIds = useMemo(() => channelPosts.map((p) => p.id), [channelPosts]);
  const { data: watchAnalytics } = useQuery({
    queryKey: ["video-watch-analytics", userId, postIds.join(",")],
    queryFn: () => fetchChannelWatchAnalytics(postIds),
    enabled: Boolean(userId && postIds.length > 0),
  });

  const { data: playlists = [], isLoading: loadingPlaylists } = useQuery({
    queryKey: ["video-channel-playlists", userId],
    queryFn: () => fetchUserPlaylists(userId),
    enabled: Boolean(userId),
  });

  const handleCreatePlaylist = async () => {
    if (!userId || !newPlaylistTitle.trim() || creatingPlaylist) return;
    setCreatingPlaylist(true);
    try {
      await createPlaylist(userId, newPlaylistTitle.trim());
      setNewPlaylistTitle("");
      await queryClient.invalidateQueries({ queryKey: ["video-channel-playlists", userId] });
    } finally {
      setCreatingPlaylist(false);
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    await deletePlaylist(playlistId);
    await queryClient.invalidateQueries({ queryKey: ["video-channel-playlists", userId] });
  };

  const isReel = (v: ChannelVideoItem) => /#shorts?\b|#reels?\b/i.test(v.content);
  const videos = useMemo(() => channelPosts.filter((v) => !isReel(v)), [channelPosts]);
  const reels = useMemo(() => channelPosts.filter((v) => isReel(v)), [channelPosts]);

  // Whole-channel live analytics computed directly from Supabase rows
  const totalViews = useMemo(
    () => channelPosts.reduce((acc, v) => acc + v.view_count, 0),
    [channelPosts]
  );
  const totalLikes = useMemo(
    () => channelPosts.reduce((acc, v) => acc + v.likes_count, 0),
    [channelPosts]
  );
  const totalComments = useMemo(
    () => channelPosts.reduce((acc, v) => acc + v.comments_count, 0),
    [channelPosts]
  );

  const handleSaveChannelName = async () => {
    if (!userId || !channelName.trim()) return;
    setSavingName(true);
    try {
      await updateUserProfile(userId, { display_name: channelName.trim() });
      await refreshUser();
      await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      setEditingChannel(false);
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2200);
    } finally {
      setSavingName(false);
    }
  };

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
          paddingTop: 14,
          paddingBottom: 28,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 820, gap: 16 }}>
          {/* Page Heading */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View>
              <Text style={{ fontSize: 20, fontWeight: "900", color: "#f5f0e6" }}>
                Your Channel
              </Text>
              <Svg width={68} height={6} viewBox="0 0 68 6">
                <Path
                  d="M1 3 Q9 0 17 3 T34 3 T51 3 T67 3"
                  fill="none"
                  stroke="#fa8231"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              </Svg>
            </View>

            <Pressable
              onPress={() => setShowAnalytics((v) => !v)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 999,
                borderWidth: 1.2,
                borderColor: showAnalytics ? "#c8a34b" : "#2e2c2a",
                backgroundColor: showAnalytics
                  ? "rgba(200,163,75,0.16)"
                  : "#131315",
                paddingHorizontal: 12,
                paddingVertical: 7,
              }}
            >
              <BarChart3 size={14} color="#c8a34b" />
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#c8a34b" }}>
                Analytics
              </Text>
            </Pressable>
          </View>

          {!isAuthenticated ? (
            <View
              style={{
                borderRadius: 22,
                borderWidth: 1.3,
                borderStyle: "dashed",
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                padding: 36,
                alignItems: "center",
                gap: 10,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#f5f0e6" }}>
                Sign in to manage your channel
              </Text>
              <Pressable
                onPress={() => router.push({ pathname: "/auth", params: { next: "/video/settings" } })}
                style={{
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 20,
                  paddingVertical: 9,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
                  Sign In
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Channel Card (Edit Channel Name + synced @handle) */}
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
                    padding: 16,
                    gap: 12,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                    <Avatar
                      size="lg"
                      sizePx={62}
                      src={user?.profile?.avatar_url}
                      fallback={user?.profile?.display_name || "P"}
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      {editingChannel ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <TextInput
                            value={channelName}
                            onChangeText={setChannelName}
                            placeholder="Channel name"
                            placeholderTextColor="#6e6a64"
                            style={{
                              flex: 1,
                              borderRadius: 12,
                              borderWidth: 1.2,
                              borderColor: "#fa8231",
                              backgroundColor: "#0a0a0b",
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              fontSize: 14,
                              fontWeight: "700",
                              color: "#f5f0e6",
                            }}
                          />
                          <Pressable
                            onPress={() => void handleSaveChannelName()}
                            disabled={savingName}
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 16,
                              backgroundColor: "#10b981",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Check size={16} color="#ffffff" />
                          </Pressable>
                          <Pressable
                            onPress={() => setEditingChannel(false)}
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 16,
                              backgroundColor: "#262523",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <X size={16} color="#c8c2b8" />
                          </Pressable>
                        </View>
                      ) : (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text style={{ fontSize: 18, fontWeight: "900", color: "#ffffff" }}>
                            {user?.profile?.display_name || "Creator"}
                          </Text>
                          {savedOk ? (
                            <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#6ee7b7" }}>
                              Saved ✓
                            </Text>
                          ) : null}
                        </View>
                      )}
                      <Text style={{ fontSize: 12.5, color: "#9e9890" }}>
                        @{user?.profile?.username || "member"} · Same handle as your profile
                      </Text>
                    </View>

                    {!editingChannel ? (
                      <Pressable
                        onPress={() => setEditingChannel(true)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          borderRadius: 999,
                          borderWidth: 1.2,
                          borderColor: "#2e2c2a",
                          backgroundColor: "#0a0a0b",
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                        }}
                      >
                        <Pencil size={13} color="#fa8231" />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#f5f0e6" }}>
                          Edit
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <Pressable
                    onPress={() => router.push("/(tabs)/settings")}
                    style={{ alignSelf: "flex-start" }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "600", color: "#c8a34b" }}>
                      Want to change @{user?.profile?.username}? Open Profile Settings →
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Whole-Channel Analytics Summary */}
              {showAnalytics ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {[
                    { label: "Total Views", value: formatViewCount(totalViews), color: "#fa8231" },
                    {
                      label: "Watch Hours",
                      value: `${(watchAnalytics?.totalWatchHours ?? 0).toFixed(2)}h`,
                      color: "#c8a34b",
                    },
                    {
                      label: "Avg % Watched",
                      value: `${watchAnalytics?.avgPctWatched ?? 0}%`,
                      color: "#6ee7b7",
                    },
                    { label: "Videos", value: String(videos.length), color: "#f5f0e6" },
                    { label: "Clips", value: String(reels.length), color: "#c8a34b" },
                    { label: "Likes", value: String(totalLikes), color: "#6ee7b7" },
                    { label: "Comments", value: String(totalComments), color: "#e8dec8" },
                  ].map((stat) => (
                    <View
                      key={stat.label}
                      style={{
                        flexGrow: 1,
                        minWidth: 96,
                        borderRadius: 16,
                        borderWidth: 1.2,
                        borderColor: "#2e2c2a",
                        backgroundColor: "#131315",
                        padding: 12,
                        gap: 3,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: "600", color: "#9e9890" }}>
                        {stat.label}
                      </Text>
                      <Text style={{ fontSize: 20, fontWeight: "900", color: stat.color }}>
                        {stat.value}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* YouTube-style Channel Tabs: Videos | Reels | Playlists */}
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(
                  [
                    { id: "videos", label: "Videos", Icon: Film },
                    { id: "reels", label: "Clips", Icon: Clapperboard },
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
              {isLoading ? (
                <ActivityIndicator color="#fa8231" style={{ paddingVertical: 32 }} />
              ) : tab === "playlists" ? (
                <View style={{ gap: 12 }}>
                  {/* Inline Create Playlist Row */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <TextInput
                      value={newPlaylistTitle}
                      onChangeText={setNewPlaylistTitle}
                      placeholder="Create a new playlist..."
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
                      onPress={() => void handleCreatePlaylist()}
                      disabled={creatingPlaylist || !newPlaylistTitle.trim()}
                      style={{
                        borderRadius: 999,
                        backgroundColor: newPlaylistTitle.trim() ? "#fa8231" : "#262523",
                        paddingHorizontal: 16,
                        paddingVertical: 9,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: "800",
                          color: newPlaylistTitle.trim() ? "#ffffff" : "#78736c",
                        }}
                      >
                        {creatingPlaylist ? "..." : "+ Create"}
                      </Text>
                    </Pressable>
                  </View>

                  {loadingPlaylists ? (
                    <ActivityIndicator color="#c8a34b" style={{ paddingVertical: 24 }} />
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
                      <Text style={{ fontSize: 12, color: "#9e9890", textAlign: "center" }}>
                        Create a playlist above or right while uploading a video.
                      </Text>
                    </View>
                  ) : (
                    <View style={{ gap: 10 }}>
                      {playlists.map((pl) => (
                        <View
                          key={pl.id}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            borderRadius: 16,
                            borderWidth: 1.2,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#131315",
                            padding: 12,
                            gap: 12,
                          }}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                            <View
                              style={{
                                width: 58,
                                height: 36,
                                borderRadius: 8,
                                overflow: "hidden",
                                backgroundColor: "#0a0a0b",
                                borderWidth: 1,
                                borderColor: "#2e2c2a",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {pl.coverUrl ? (
                                <Image
                                  source={{ uri: pl.coverUrl }}
                                  style={{ width: "100%", height: "100%" }}
                                  resizeMode="cover"
                                />
                              ) : (
                                <ListVideo size={16} color="#c8a34b" />
                              )}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text
                                numberOfLines={1}
                                style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}
                              >
                                {pl.title}
                              </Text>
                              <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                                {pl.videoCount} {pl.videoCount === 1 ? "video" : "videos"}
                              </Text>
                            </View>
                          </View>

                          <Pressable
                            onPress={() => void handleDeletePlaylist(pl.id)}
                            hitSlop={8}
                            style={{ padding: 6 }}
                          >
                            <Trash2 size={15} color="#9e9890" />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ) : (tab === "videos" ? videos : reels).length === 0 ? (
                <View
                  style={{
                    borderRadius: 20,
                    borderWidth: 1.3,
                    borderStyle: "dashed",
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0e0e10",
                    padding: 36,
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
                    No {tab === "videos" ? "videos" : "clips"} uploaded yet
                  </Text>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/video/upload" as never,
                        params: { kind: tab === "videos" ? "video" : "clip" },
                      } as never)
                    }
                    style={{
                      borderRadius: 999,
                      backgroundColor: "#fa8231",
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                      Upload {tab === "videos" ? "video" : "clip"} ✦
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {(tab === "videos" ? videos : reels).map((item) => {
                    const statsOpen = selectedVideoStats === item.id;
                    const vStats = watchAnalytics?.byPostId[item.id];
                    return (
                      <View
                        key={item.id}
                        style={{
                          borderRadius: 16,
                          borderWidth: 1.2,
                          borderColor: "#2e2c2a",
                          backgroundColor: "#131315",
                          padding: 13,
                          gap: 10,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                          }}
                        >
                          <Pressable
                            onPress={() =>
                              router.push({
                                pathname: "/video/[videoId]" as never,
                                params: { videoId: item.id },
                              } as never)
                            }
                            style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}
                          >
                            <View
                              style={{
                                width: 56,
                                height: 34,
                                borderRadius: 8,
                                overflow: "hidden",
                                backgroundColor: "#0a0a0b",
                                borderWidth: 1,
                                borderColor: "#2e2c2a",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {item.thumbnail_url ? (
                                <Image
                                  source={{ uri: item.thumbnail_url }}
                                  style={{ width: "100%", height: "100%" }}
                                  resizeMode="cover"
                                />
                              ) : (
                                <Film size={14} color="#9e9890" />
                              )}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text
                                numberOfLines={1}
                                style={{ fontSize: 13.5, fontWeight: "700", color: "#f5f0e6" }}
                              >
                                {item.title || "Untitled"}
                              </Text>
                              <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                                {formatViewCount(item.view_count)} views · {item.likes_count} likes
                              </Text>
                            </View>
                          </Pressable>

                          <Pressable
                            onPress={() =>
                              setSelectedVideoStats(statsOpen ? null : item.id)
                            }
                            style={{
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: statsOpen ? "#c8a34b" : "#2e2c2a",
                              paddingHorizontal: 11,
                              paddingVertical: 6,
                            }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#c8a34b" }}>
                              {statsOpen ? "Hide" : "Stats"}
                            </Text>
                          </Pressable>
                        </View>

                        {statsOpen ? (
                          <View
                            style={{
                              borderTopWidth: 1,
                              borderStyle: "dashed",
                              borderTopColor: "#262523",
                              paddingTop: 10,
                              gap: 12,
                            }}
                          >
                            <View
                              style={{
                                flexDirection: "row",
                                justifyContent: "space-around",
                                flexWrap: "wrap",
                                rowGap: 8,
                              }}
                            >
                              <View style={{ alignItems: "center", minWidth: 56 }}>
                                <Text style={{ fontSize: 15, fontWeight: "900", color: "#fa8231" }}>
                                  {item.view_count}
                                </Text>
                                <Text style={{ fontSize: 11, color: "#9e9890" }}>Views</Text>
                              </View>
                              <View style={{ alignItems: "center", minWidth: 56 }}>
                                <Text style={{ fontSize: 15, fontWeight: "900", color: "#c8a34b" }}>
                                  {formatWatchDuration(vStats?.totalWatchedSeconds ?? 0)}
                                </Text>
                                <Text style={{ fontSize: 11, color: "#9e9890" }}>Watch Time</Text>
                              </View>
                              <View style={{ alignItems: "center", minWidth: 56 }}>
                                <Text style={{ fontSize: 15, fontWeight: "900", color: "#6ee7b7" }}>
                                  {vStats?.avgPctWatched ?? 0}%
                                </Text>
                                <Text style={{ fontSize: 11, color: "#9e9890" }}>Avg Watched</Text>
                              </View>
                              <View style={{ alignItems: "center", minWidth: 56 }}>
                                <Text style={{ fontSize: 15, fontWeight: "900", color: "#6ee7b7" }}>
                                  {item.likes_count}
                                </Text>
                                <Text style={{ fontSize: 11, color: "#9e9890" }}>Likes</Text>
                              </View>
                              <View style={{ alignItems: "center", minWidth: 56 }}>
                                <Text style={{ fontSize: 15, fontWeight: "900", color: "#e8dec8" }}>
                                  {item.comments_count}
                                </Text>
                                <Text style={{ fontSize: 11, color: "#9e9890" }}>Comments</Text>
                              </View>
                            </View>

                            {vStats && vStats.sessionsCount > 0 ? (
                              <RetentionCurve points={vStats.retentionCurve} />
                            ) : (
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  color: "#78736c",
                                  textAlign: "center",
                                }}
                              >
                                Retention curve appears after viewers watch this video.
                              </Text>
                            )}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <VideoBottomNav active="settings" />
    </SafeAreaView>
  );
}
