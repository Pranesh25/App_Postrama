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
  Calendar,
  ExternalLink,
  MapPin,
  Settings,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { EarlyAdopterBadge, VerifiedTick } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PostCard } from "@/components/feed/PostCard";
import {
  fetchPostsByUserId,
  fetchProfileByUsername,
  toggleFollowUser,
} from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { isEarlyAdopter } from "@/lib/utils/postMetrics";
import { PLATFORM_LABELS, type SocialPlatform } from "@/lib/utils/linkValidation";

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
        </View>

        {/* User Posts */}
        {loadingPosts ? (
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
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
