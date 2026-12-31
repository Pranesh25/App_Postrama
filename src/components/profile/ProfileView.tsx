import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  PenSquare,
  Settings,
  Share2,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { Avatar } from "@/components/ui/Avatar";
import { EarlyAdopterBadge, VerifiedTick } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PostCard } from "@/components/feed/PostCard";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchPostsByUserId,
  fetchProfileByUsername,
  toggleFollowUser,
} from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { isEarlyAdopter } from "@/lib/utils/postMetrics";
import { PLATFORM_LABELS, type SocialPlatform } from "@/lib/utils/linkValidation";

type ProfileTab = "posts" | "replies" | "likes" | "groups";

interface ProfileViewProps {
  username: string;
  showBack?: boolean;
}

/**
 * Shared profile screen used by both app/(tabs)/profile.tsx and app/profile/[username].tsx.
 */
export function ProfileView({ username, showBack = false }: ProfileViewProps) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const [followLoading, setFollowLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [copiedShare, setCopiedShare] = useState(false);

  // Fix web browser tab title so /profile never stays stuck on "Postrama — Feed".
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && username) {
      document.title = `@${username} — Postrama`;
    }
  }, [username]);

  const { data: profileRes, isLoading: loadingProfile } = useQuery({
    queryKey: ["profile-detail", username, currentUserId],
    queryFn: () => fetchProfileByUsername(username, currentUserId || null),
    enabled: Boolean(username),
  });

  const profile = profileRes?.data ?? null;
  const isOwn = Boolean(profile && profile.id === currentUserId);

  const { data: postsRes, isLoading: loadingPosts } = useQuery({
    queryKey: ["profile-posts", profile?.id, currentUserId],
    queryFn: () =>
      fetchPostsByUserId(profile!.id, currentUserId || null),
    enabled: Boolean(profile?.id),
  });

  const posts = postsRes?.data ?? [];

  const { data: badges = [] } = useQuery({
    queryKey: ["profile-badges", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("user_badges")
        .select("id, badge_type, awarded_at")
        .eq("user_id", profile.id)
        .order("awarded_at", { ascending: false });
      return data ?? [];
    },
    enabled: Boolean(profile?.id),
  });

  const { data: replies = [], isLoading: loadingReplies } = useQuery({
    queryKey: ["profile-replies", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("comments")
        .select("id, content, created_at, post_id")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40);
      return data ?? [];
    },
    enabled: Boolean(profile?.id) && activeTab === "replies",
  });

  const { data: likedPosts = [], isLoading: loadingLikes } = useQuery({
    queryKey: ["profile-likes", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("likes")
        .select("id, created_at, post_id, posts(id, content, created_at)")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40);
      return data ?? [];
    },
    enabled: Boolean(profile?.id) && activeTab === "likes",
  });

  const { data: joinedGroups = [], isLoading: loadingGroups } = useQuery({
    queryKey: ["profile-groups", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("community_members")
        .select("id, community_id, communities(id, name, description, visibility, member_count)")
        .eq("user_id", profile.id)
        .order("joined_at", { ascending: false });
      return data ?? [];
    },
    enabled: Boolean(profile?.id) && activeTab === "groups",
  });

  const handleFollowToggle = async () => {
    if (!profile) return;
    if (!isAuthenticated) {
      router.push({
        pathname: "/auth",
        params: { next: `/profile/${profile.username}` },
      });
      return;
    }
    setFollowLoading(true);
    try {
      await toggleFollowUser(
        profile.id,
        currentUserId,
        Boolean(profile.is_following)
      );
      await queryClient.invalidateQueries({
        queryKey: ["profile-detail", username],
      });
      await queryClient.invalidateQueries({ queryKey: ["following-ids"] });
    } finally {
      setFollowLoading(false);
    }
  };

  const handleShareProfile = async () => {
    if (!profile) return;
    const url = `https://postrama.com/profile/${profile.username}`;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
        return;
      }
      await Share.share({
        message: `Check out @${profile.username} on Postrama: ${url}`,
        url,
      });
    } catch {
      // Non-fatal if clipboard/share is cancelled
    }
  };

  if (loadingProfile) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background dark:bg-background-dark">
        <ActivityIndicator size="large" color="#fa8231" />
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
        {showBack && (
          <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
            <Pressable onPress={() => router.back()}>
              <ArrowLeft size={20} color="#fa8231" />
            </Pressable>
            <Text className="text-lg font-semibold text-foreground dark:text-foreground-dark">
              Profile
            </Text>
          </View>
        )}
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
            @{username} not found
          </Text>
          <Button variant="outline" onPress={() => router.replace("/")}>
            Back to Feed
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const socialEntries = Object.entries(profile.social_links ?? {}).filter(
    ([, val]) => Boolean(val)
  ) as [SocialPlatform, string][];

  const joinedLabel = (() => {
    try {
      return new Date(profile.created_at).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      });
    } catch {
      return "";
    }
  })();

  const EmptyDoodle = ({
    text,
    cta,
  }: {
    text: string;
    cta?: { label: string; onPress: () => void };
  }) => (
    <View
      style={{
        alignItems: "center",
        paddingHorizontal: 24,
        paddingVertical: 56,
        gap: 10,
        position: "relative",
      }}
    >
      <Svg
        width={240}
        height={96}
        viewBox="0 0 240 96"
        style={{ position: "absolute", top: 20, opacity: 0.24 }}
        pointerEvents="none"
      >
        <Path
          d="M24 34 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
          fill="#c8a34b"
        />
        <Path
          d="M212 22 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z"
          fill="#fa8231"
        />
        <Circle
          cx={194}
          cy={76}
          r={4}
          fill="none"
          stroke="#fa8231"
          strokeWidth={1.3}
        />
        <Path
          d="M18 76 q12 -9 24 0 t24 0"
          fill="none"
          stroke="#e8dec8"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      </Svg>
      <Text style={{ fontSize: 14, fontWeight: "600", color: "#9e9890" }}>
        {text}
      </Text>
      {cta ? (
        <Pressable
          onPress={cta.onPress}
          style={({ pressed }) => [
            {
              marginTop: 6,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 999,
              backgroundColor: "#fa8231",
              paddingHorizontal: 16,
              paddingVertical: 8,
            },
            pressed && { opacity: 0.85 },
          ]}
        >
          <PenSquare size={14} color="#ffffff" />
          <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#ffffff" }}>
            {cta.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      {/* Dashed Zine Header */}
      <View
        className="flex-row items-center justify-between px-4 py-3"
        style={{
          borderBottomWidth: 1,
          borderStyle: "dashed",
          borderBottomColor: "#2e2c2a",
        }}
      >
        <View className="flex-row items-center gap-3">
          {showBack ? (
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
              }}
            >
              <ArrowLeft size={18} color="#fa8231" />
            </Pressable>
          ) : null}
          <View>
            <Text
              style={{ fontSize: 17, fontWeight: "800", color: "#f5f0e6" }}
            >
              {profile.display_name}
            </Text>
            <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </Text>
          </View>
        </View>

        {isOwn ? (
          <Pressable
            onPress={() => router.push("/(tabs)/settings")}
            accessibilityLabel="Settings"
            style={({ pressed }) => [
              {
                width: 40,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
              },
              pressed && { opacity: 0.78 },
            ]}
          >
            <Svg
              viewBox="0 0 42 42"
              width={40}
              height={40}
              style={{ position: "absolute", top: 0, left: 0 }}
            >
              <Circle
                cx={21}
                cy={21}
                r={18}
                fill="#131315"
                stroke="#c8a34b"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
            </Svg>
            <View style={{ zIndex: 1 }}>
              <Settings size={16} color="#fa8231" />
            </View>
          </Pressable>
        ) : null}
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 36 }}>
        {/* Doodled Sketchbook Banner */}
        <View
          style={{
            height: 108,
            backgroundColor: "#0c0c0e",
            borderBottomWidth: 1,
            borderStyle: "dashed",
            borderBottomColor: "#3d3420",
            overflow: "hidden",
            position: "relative",
          }}
        >
          <Svg
            viewBox="0 0 600 108"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            preserveAspectRatio="xMidYMid slice"
          >
            <Path
              d="M46 28 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
              fill="#c8a34b"
              opacity={0.45}
            />
            <Path
              d="M540 32 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
              fill="#fa8231"
              opacity={0.5}
            />
            <Path
              d="M120 72 q22 -24 44 0 t44 0"
              fill="none"
              stroke="#c8a34b"
              strokeWidth={1.4}
              strokeDasharray="4 4"
              opacity={0.35}
            />
            <Path
              d="M360 24 q30 34 72 -4"
              fill="none"
              stroke="#fa8231"
              strokeWidth={1.6}
              strokeLinecap="round"
              opacity={0.32}
            />
            <Circle
              cx={268}
              cy={34}
              r={6}
              fill="none"
              stroke="#e8dec8"
              strokeWidth={1.3}
              opacity={0.28}
            />
            <Circle
              cx={482}
              cy={76}
              r={4}
              fill="#c8a34b"
              opacity={0.35}
            />
          </Svg>
        </View>

        {/* Centered Zine Profile Info Card with gold hard-offset shadow */}
        <View
          style={{
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            paddingHorizontal: 16,
            marginTop: -42,
          }}
        >
          {/* Overlapping Scribble-Ring Avatar + Action Pills */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <View
              style={{
                width: 84,
                height: 84,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Svg
                viewBox="0 0 88 88"
                width={84}
                height={84}
                style={{ position: "absolute", top: 0, left: 0 }}
              >
                <Path
                  d="M44 4 C68 3 85 20 83 45 C81 69 63 85 40 83 C18 81 4 62 6 39 C8 16 24 5 49 6"
                  fill="#000000"
                  stroke="#fa8231"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
                <Path
                  d="M36 6 C62 4 82 22 79 47 C76 70 57 83 34 80"
                  fill="none"
                  stroke="#c8a34b"
                  strokeWidth={1.4}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  opacity={0.85}
                />
              </Svg>
              <View
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 34,
                  overflow: "hidden",
                  backgroundColor: "#131315",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Avatar
                  size="lg"
                  src={profile.avatar_url}
                  fallback={profile.display_name}
                  className="h-16 w-16"
                />
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={handleShareProfile}
                accessibilityLabel="Share profile"
                style={({ pressed }) => [
                  {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    borderRadius: 999,
                    borderWidth: 1.3,
                    borderColor: copiedShare ? "#10b981" : "#2e2c2a",
                    backgroundColor: "#131315",
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                  },
                  pressed && { opacity: 0.78 },
                ]}
              >
                {copiedShare ? (
                  <Check size={14} color="#10b981" />
                ) : (
                  <Share2 size={14} color="#c8a34b" />
                )}
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: copiedShare ? "#10b981" : "#e8dec8",
                  }}
                >
                  {copiedShare ? "Copied!" : "Share"}
                </Text>
              </Pressable>

              {isOwn ? (
                <Pressable
                  onPress={() => router.push("/(tabs)/settings")}
                  style={({ pressed }) => [
                    {
                      borderRadius: 999,
                      borderWidth: 1.3,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      shadowColor: "#c8a34b",
                      shadowOffset: { width: 2, height: 2 },
                      shadowOpacity: 0.3,
                      shadowRadius: 0,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#f5f0e6",
                    }}
                  >
                    Edit Profile
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleFollowToggle}
                  disabled={followLoading}
                  style={({ pressed }) => [
                    {
                      borderRadius: 999,
                      borderWidth: 1.3,
                      borderColor: profile.is_following ? "#2e2c2a" : "#fa8231",
                      backgroundColor: profile.is_following ? "#131315" : "#fa8231",
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                    },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#ffffff",
                    }}
                  >
                    {followLoading
                      ? "..."
                      : profile.is_following
                        ? "Following"
                        : "Follow"}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          {/* Compact Zine Card */}
          <View style={{ position: "relative", marginBottom: 14 }}>
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 4,
                left: 4,
                right: -4,
                bottom: -4,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: "rgba(200,163,75,0.34)",
                backgroundColor: "rgba(200,163,75,0.07)",
              }}
            />
            <View
              style={{
                borderRadius: 18,
                borderWidth: 1.4,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                padding: 16,
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                <Text
                  style={{ fontSize: 20, fontWeight: "800", color: "#f5f0e6" }}
                >
                  {profile.display_name}
                </Text>
                {profile.is_verified ? <VerifiedTick size={16} /> : null}
                {isEarlyAdopter(profile.created_at) ? <EarlyAdopterBadge /> : null}
              </View>
              <Text style={{ fontSize: 13, color: "#9e9890", marginTop: -4 }}>
                @{profile.username}
              </Text>

              {profile.bio ? (
                <Text
                  style={{
                    fontSize: 13.5,
                    lineHeight: 20,
                    color: "#e8dec8",
                    marginTop: 2,
                  }}
                >
                  {profile.bio}
                </Text>
              ) : null}

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 14,
                  marginTop: 2,
                }}
              >
                {profile.location ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <MapPin size={13} color="#c8a34b" />
                    <Text style={{ fontSize: 12, color: "#9e9890" }}>
                      {profile.location}
                    </Text>
                  </View>
                ) : null}
                {joinedLabel ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Calendar size={13} color="#c8a34b" />
                    <Text style={{ fontSize: 12, color: "#9e9890" }}>
                      Joined {joinedLabel}
                    </Text>
                  </View>
                ) : null}
              </View>

              {socialEntries.length > 0 ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                  {socialEntries.map(([platform, url]) => (
                    <Pressable
                      key={platform}
                      onPress={() => {
                        Linking.openURL(url).catch(() => {});
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: "#2e2c2a",
                        backgroundColor: "#0a0a0b",
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                      }}
                    >
                      <ExternalLink size={11} color="#fa8231" />
                      <Text style={{ fontSize: 11, fontWeight: "600", color: "#fa8231" }}>
                        {PLATFORM_LABELS[platform] ?? platform}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 18,
                  paddingTop: 6,
                  borderTopWidth: 1,
                  borderStyle: "dashed",
                  borderTopColor: "#262523",
                  marginTop: 4,
                }}
              >
                <Text style={{ fontSize: 12.5, color: "#9e9890" }}>
                  <Text style={{ fontWeight: "800", color: "#f5f0e6" }}>
                    {profile.following_count ?? 0}
                  </Text>{" "}
                  Following
                </Text>
                <Text style={{ fontSize: 12.5, color: "#9e9890" }}>
                  <Text style={{ fontWeight: "800", color: "#f5f0e6" }}>
                    {profile.followers_count ?? 0}
                  </Text>{" "}
                  Followers
                </Text>
              </View>

              {badges.length > 0 ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                  {badges.map((b) => (
                    <View
                      key={b.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: "#3d3420",
                        backgroundColor: "#0c0c0e",
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                      }}
                    >
                      <Award size={12} color="#c8a34b" />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "600",
                          color: "#e8dec8",
                          textTransform: "capitalize",
                        }}
                      >
                        {b.badge_type.replace(/[_-]+/g, " ")}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* Profile Tabs with wavy hand-drawn orange underline */}
        <View
          style={{
            flexDirection: "row",
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            borderBottomWidth: 1,
            borderStyle: "dashed",
            borderBottomColor: "#262523",
            paddingHorizontal: 8,
            paddingTop: 4,
          }}
        >
          {(
            [
              { id: "posts", label: "Posts" },
              { id: "replies", label: "Replies" },
              { id: "likes", label: "Likes" },
              { id: "groups", label: "Groups" },
            ] as { id: ProfileTab; label: string }[]
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 10,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    color: active ? "#fa8231" : "#9e9890",
                    fontWeight: active ? "700" : "600",
                  }}
                >
                  {t.label}
                </Text>
                <Svg
                  width={46}
                  height={6}
                  viewBox="0 0 46 6"
                  style={{ marginTop: 4, opacity: active ? 1 : 0 }}
                >
                  <Path
                    d="M1 3 Q6 0 11 3 T23 3 T35 3 T45 3"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </Pressable>
            );
          })}
        </View>

        {/* Tab Content */}
        <View style={{ width: "100%", maxWidth: 620, alignSelf: "center" }}>
          {activeTab === "posts" ? (
            loadingPosts ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
            ) : posts.length === 0 ? (
              <EmptyDoodle
                text="No public posts yet."
                cta={
                  isOwn
                    ? {
                        label: "Write your first post",
                        onPress: () => router.push("/compose"),
                      }
                    : undefined
                }
              />
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                  onCardPress={() =>
                    router.push({
                      pathname: "/post/[postId]",
                      params: { postId: post.id },
                    })
                  }
                  onTagOrMentionPress={(label) => {
                    if (label.startsWith("#")) {
                      router.push({
                        pathname: "/hashtag/[tag]",
                        params: { tag: label.slice(1) },
                      });
                    } else if (label.startsWith("@")) {
                      router.push({
                        pathname: "/profile/[username]",
                        params: { username: label.slice(1) },
                      });
                    }
                  }}
                />
              ))
            )
          ) : activeTab === "replies" ? (
            loadingReplies ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
            ) : replies.length === 0 ? (
              <EmptyDoodle text="No replies yet." />
            ) : (
              <View style={{ padding: 16, gap: 10 }}>
                {replies.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() =>
                      router.push({
                        pathname: "/post/[postId]",
                        params: { postId: r.post_id },
                      })
                    }
                    style={{
                      borderRadius: 16,
                      borderWidth: 1.3,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      padding: 14,
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 13.5, color: "#f5f0e6" }}>
                      {r.content}
                    </Text>
                    <Text style={{ fontSize: 11, color: "#9e9890" }}>
                      {new Date(r.created_at).toLocaleDateString()} · View thread →
                    </Text>
                  </Pressable>
                ))}
              </View>
            )
          ) : activeTab === "likes" ? (
            loadingLikes ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
            ) : likedPosts.length === 0 ? (
              <EmptyDoodle text="No liked posts yet." />
            ) : (
              <View style={{ padding: 16, gap: 10 }}>
                {likedPosts.map((row) => {
                  const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
                  if (!post) return null;
                  return (
                    <Pressable
                      key={row.id}
                      onPress={() =>
                        router.push({
                          pathname: "/post/[postId]",
                          params: { postId: post.id },
                        })
                      }
                      style={{
                        borderRadius: 16,
                        borderWidth: 1.3,
                        borderColor: "#2e2c2a",
                        backgroundColor: "#131315",
                        padding: 14,
                        gap: 4,
                      }}
                    >
                      <Text
                        style={{ fontSize: 13.5, color: "#f5f0e6" }}
                        numberOfLines={3}
                      >
                        {post.content}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#9e9890" }}>
                        {new Date(post.created_at).toLocaleDateString()} · Open post →
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )
          ) : loadingGroups ? (
            <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
          ) : joinedGroups.length === 0 ? (
            <EmptyDoodle text="Not in any communities yet." />
          ) : (
            <View style={{ padding: 16, gap: 10 }}>
              {joinedGroups.map((row) => {
                const comm = Array.isArray(row.communities)
                  ? row.communities[0]
                  : row.communities;
                if (!comm) return null;
                const isPrivate = comm.visibility === "private";
                return (
                  <Pressable
                    key={row.id}
                    onPress={() =>
                      router.push({
                        pathname: "/community/[communityId]",
                        params: { communityId: comm.id },
                      })
                    }
                    style={{
                      borderRadius: 16,
                      borderWidth: 1.3,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      padding: 14,
                      gap: 4,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      {isPrivate ? (
                        <Lock size={13} color="#c8a34b" />
                      ) : (
                        <Globe size={13} color="#fa8231" />
                      )}
                      <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#f5f0e6" }}>
                        {comm.name}
                      </Text>
                    </View>
                    {comm.description ? (
                      <Text
                        style={{ fontSize: 12, color: "#9e9890" }}
                        numberOfLines={2}
                      >
                        {comm.description}
                      </Text>
                    ) : null}
                    <Text style={{ fontSize: 11, color: "#9e9890" }}>
                      {comm.member_count} members
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
