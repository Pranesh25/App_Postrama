import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Award,
  Calendar,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  Settings,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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
import { cn } from "@/lib/utils";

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

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-row items-center gap-3">
          {showBack ? (
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
            >
              <ArrowLeft size={20} color="#fa8231" />
            </Pressable>
          ) : null}
          <View>
            <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
              {profile.display_name}
            </Text>
            <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </Text>
          </View>
        </View>

        {isOwn ? (
          <Pressable
            onPress={() => router.push("/(tabs)/settings")}
            className="h-9 w-9 items-center justify-center rounded-full border border-border dark:border-border-dark active:opacity-70"
          >
            <Settings size={16} color="#fa8231" />
          </Pressable>
        ) : null}
      </View>

      <ScrollView className="flex-1">
        {/* Banner */}
        <View className="h-24 bg-featured-bg border-b border-featured-border" />

        {/* Profile Info */}
        <View className="px-4 pb-4 border-b border-border dark:border-border-dark">
          <View className="-mt-8 flex-row items-end justify-between">
            <View className="rounded-full border-4 border-background dark:border-background-dark">
              <Avatar
                size="lg"
                src={profile.avatar_url}
                fallback={profile.display_name}
                className="h-16 w-16"
              />
            </View>

            {isOwn ? (
              <Button
                variant="outline"
                size="sm"
                onPress={() => router.push("/(tabs)/settings")}
              >
                Edit Profile
              </Button>
            ) : (
              <Button
                variant={profile.is_following ? "outline" : "default"}
                size="sm"
                loading={followLoading}
                onPress={handleFollowToggle}
              >
                {profile.is_following ? "Following" : "Follow"}
              </Button>
            )}
          </View>

          <View className="mt-3 flex-row flex-wrap items-center gap-1.5">
            <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
              {profile.display_name}
            </Text>
            {profile.is_verified ? <VerifiedTick size={16} /> : null}
            {isEarlyAdopter(profile.created_at) ? <EarlyAdopterBadge /> : null}
          </View>
          <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
            @{profile.username}
          </Text>

          {profile.bio ? (
            <Text className="mt-2.5 text-sm leading-5 text-foreground dark:text-foreground-dark">
              {profile.bio}
            </Text>
          ) : null}

          <View className="mt-3 flex-row flex-wrap items-center gap-4">
            {profile.location ? (
              <View className="flex-row items-center gap-1">
                <MapPin size={13} color="#94a3b8" />
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  {profile.location}
                </Text>
              </View>
            ) : null}
            {joinedLabel ? (
              <View className="flex-row items-center gap-1">
                <Calendar size={13} color="#94a3b8" />
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  Joined {joinedLabel}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Social Links */}
          {socialEntries.length > 0 && (
            <View className="mt-3 flex-row flex-wrap gap-2">
              {socialEntries.map(([platform, url]) => (
                <Pressable
                  key={platform}
                  onPress={() => {
                    Linking.openURL(url).catch(() => {});
                  }}
                  className="flex-row items-center gap-1 rounded-full border border-border dark:border-border-dark px-2.5 py-1 active:opacity-70"
                >
                  <ExternalLink size={11} color="#fa8231" />
                  <Text className="text-[11px] font-medium text-primary">
                    {PLATFORM_LABELS[platform] ?? platform}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* Follow Counters */}
          <View className="mt-3 flex-row items-center gap-5">
            <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
              <Text className="font-bold text-foreground dark:text-foreground-dark">
                {profile.following_count ?? 0}
              </Text>{" "}
              Following
            </Text>
            <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
              <Text className="font-bold text-foreground dark:text-foreground-dark">
                {profile.followers_count ?? 0}
              </Text>{" "}
              Followers
            </Text>
          </View>

          {/* Earned Badges (matches old_web BadgesSection) */}
          {badges.length > 0 ? (
            <View className="mt-3 flex-row flex-wrap gap-1.5">
              {badges.map((b) => (
                <View
                  key={b.id}
                  className="flex-row items-center gap-1 rounded-full border border-featured-border bg-featured-bg px-2.5 py-1"
                >
                  <Award size={12} color="#c8a34b" />
                  <Text className="text-[11px] font-semibold capitalize text-featured-fg">
                    {b.badge_type.replace(/[_-]+/g, " ")}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Profile Tabs (matches old_web ProfileBody: Posts | Replies | Likes | Groups) */}
        <View className="flex-row border-b border-border dark:border-border-dark bg-background dark:bg-background-dark">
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
                className="flex-1 items-center py-3"
              >
                <Text
                  className={cn(
                    "text-xs",
                    active
                      ? "font-bold text-primary"
                      : "font-medium text-muted-foreground dark:text-muted-foreground-dark"
                  )}
                >
                  {t.label}
                </Text>
                <View
                  className={cn(
                    "mt-1.5 h-0.5 w-10 rounded-full",
                    active ? "bg-primary" : "bg-transparent"
                  )}
                />
              </Pressable>
            );
          })}
        </View>

        {/* Tab Content */}
        {activeTab === "posts" ? (
          loadingPosts ? (
            <ActivityIndicator color="#fa8231" className="py-10" />
          ) : posts.length === 0 ? (
            <View className="items-center px-6 py-12">
              <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                No public posts yet.
              </Text>
            </View>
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
            <ActivityIndicator color="#fa8231" className="py-10" />
          ) : replies.length === 0 ? (
            <View className="items-center px-6 py-12">
              <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                No replies yet.
              </Text>
            </View>
          ) : (
            <View className="p-4 gap-2.5">
              {replies.map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() =>
                    router.push({
                      pathname: "/post/[postId]",
                      params: { postId: r.post_id },
                    })
                  }
                  className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-3.5 gap-1 active:opacity-80"
                >
                  <Text className="text-sm text-foreground dark:text-foreground-dark">
                    {r.content}
                  </Text>
                  <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                    {new Date(r.created_at).toLocaleDateString()} · View thread →
                  </Text>
                </Pressable>
              ))}
            </View>
          )
        ) : activeTab === "likes" ? (
          loadingLikes ? (
            <ActivityIndicator color="#fa8231" className="py-10" />
          ) : likedPosts.length === 0 ? (
            <View className="items-center px-6 py-12">
              <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                No liked posts yet.
              </Text>
            </View>
          ) : (
            <View className="p-4 gap-2.5">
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
                    className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-3.5 gap-1 active:opacity-80"
                  >
                    <Text
                      className="text-sm text-foreground dark:text-foreground-dark"
                      numberOfLines={3}
                    >
                      {post.content}
                    </Text>
                    <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                      {new Date(post.created_at).toLocaleDateString()} · Open post →
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )
        ) : loadingGroups ? (
          <ActivityIndicator color="#fa8231" className="py-10" />
        ) : joinedGroups.length === 0 ? (
          <View className="items-center px-6 py-12">
            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
              Not in any communities yet.
            </Text>
          </View>
        ) : (
          <View className="p-4 gap-2.5">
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
                  className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-3.5 gap-1 active:opacity-80"
                >
                  <View className="flex-row items-center gap-1.5">
                    {isPrivate ? (
                      <Lock size={13} color="#c8a34b" />
                    ) : (
                      <Globe size={13} color="#fa8231" />
                    )}
                    <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                      {comm.name}
                    </Text>
                  </View>
                  {comm.description ? (
                    <Text
                      className="text-xs text-muted-foreground dark:text-muted-foreground-dark"
                      numberOfLines={2}
                    >
                      {comm.description}
                    </Text>
                  ) : null}
                  <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                    {comm.member_count} members
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
