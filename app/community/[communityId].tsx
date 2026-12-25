import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  Globe,
  Lock,
  ShieldAlert,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import {
  fetchCommunityDetail,
  toggleCommunityMembership,
} from "@/lib/data/communityRepository";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

/**
 * Phase 4 — Mobile refactor of twttr-clone-central/src/pages/Community.tsx.
 * Enforces canReadCommunityContent():
 * - Public or member/creator -> full posts list
 * - Private non-member -> title-only previews ONLY (never renders post body!)
 */
export default function CommunityDetailScreen() {
  const { communityId } = useLocalSearchParams<{ communityId: string }>();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const viewerId = user?.id ?? null;
  const [joining, setJoining] = useState(false);

  const { data: detail, isLoading } = useQuery({
    queryKey: ["community-detail", communityId, viewerId],
    queryFn: () => fetchCommunityDetail(communityId || "", viewerId),
    enabled: Boolean(communityId),
  });

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/communities");
  };

  const handleJoinToggle = async () => {
    if (!detail?.community) return;
    if (!viewerId || !isAuthenticated) {
      router.push({
        pathname: "/auth",
        params: { next: `/community/${detail.community.id}` },
      });
      return;
    }
    setJoining(true);
    try {
      await toggleCommunityMembership(
        detail.community.id,
        viewerId,
        Boolean(detail.community.is_member),
        user?.profile ?? null
      );
      await queryClient.invalidateQueries({
        queryKey: ["community-detail", communityId],
      });
      await queryClient.invalidateQueries({ queryKey: ["communities"] });
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
    } finally {
      setJoining(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background dark:bg-background-dark">
        <ActivityIndicator size="large" color="#fa8231" />
      </SafeAreaView>
    );
  }

  const comm = detail?.community;
  if (!comm) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background dark:bg-background-dark gap-3 px-6">
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Community not found
        </Text>
        <Button onPress={handleBack}>Back</Button>
      </SafeAreaView>
    );
  }

  const isPrivate = comm.visibility === "private";

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-1 flex-row items-center gap-3">
          <Pressable
            onPress={handleBack}
            className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          >
            <ArrowLeft size={20} color="#fa8231" />
          </Pressable>
          <View className="flex-1">
            <Text
              numberOfLines={1}
              className="text-base font-bold text-foreground dark:text-foreground-dark"
            >
              {comm.name}
            </Text>
            <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
              {isPrivate ? "Private community" : "Public community"}
            </Text>
          </View>
        </View>

        <Button
          variant={comm.is_member ? "outline" : "default"}
          size="sm"
          loading={joining}
          onPress={handleJoinToggle}
        >
          {comm.is_member ? "Leave" : "Join"}
        </Button>
      </View>

      <ScrollView className="flex-1">
        {/* Community Summary */}
        <View className="border-b border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-2.5">
          <View className="flex-row items-center gap-2">
            {isPrivate ? (
              <Lock size={16} color="#c8a34b" />
            ) : (
              <Globe size={16} color="#fa8231" />
            )}
            <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
              {comm.name}
            </Text>
          </View>

          {comm.description ? (
            <Text className="text-sm leading-5 text-muted-foreground dark:text-muted-foreground-dark">
              {comm.description}
            </Text>
          ) : null}

          <View className="flex-row items-center gap-4 pt-1">
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/community/[communityId]/members",
                  params: { communityId: comm.id },
                })
              }
              className="flex-row items-center gap-1.5 rounded-full border border-border dark:border-border-dark px-3 py-1 active:opacity-75"
            >
              <Users size={13} color="#fa8231" />
              <Text className="text-xs font-semibold text-primary">
                {comm.member_count ?? 0}{" "}
                {(comm.member_count ?? 0) === 1 ? "member" : "members"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Access Gate OR Posts */}
        {!detail.canRead ? (
          <View className="p-4 gap-3">
            <View className="rounded-2xl border border-featured-border bg-featured-bg p-4 gap-2">
              <View className="flex-row items-center gap-2">
                <ShieldAlert size={18} color="#c8a34b" />
                <Text className="text-sm font-bold text-featured-gold">
                  Private Community — Title-Only Previews
                </Text>
              </View>
              <Text className="text-xs leading-5 text-featured-fg/90">
                Join this community to read full discussions, media, and replies.
                Only thread titles are visible to non-members.
              </Text>
              <Button
                size="sm"
                className="mt-1 self-start bg-featured-gold"
                onPress={handleJoinToggle}
                loading={joining}
              >
                <Text className="text-xs font-bold text-black">
                  Join to unlock discussions
                </Text>
              </Button>
            </View>

            {detail.titleOnlyPreviews.map((preview) => (
              <View
                key={preview.id}
                className="rounded-2xl border border-featured-border bg-[#121212] p-4"
              >
                <Text className="text-[10px] font-semibold uppercase tracking-wider text-featured-gold">
                  Title Preview · {formatRelativeTime(preview.created_at)}
                </Text>
                <Text className="mt-1 text-sm font-semibold text-featured-fg">
                  {preview.title}
                </Text>
              </View>
            ))}
          </View>
        ) : detail.posts.length === 0 ? (
          <View className="items-center px-6 py-12">
            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
              No discussions yet in this community.
            </Text>
          </View>
        ) : (
          detail.posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={viewerId ?? ""}
              onCardPress={() =>
                router.push({
                  pathname: "/post/[postId]",
                  params: { postId: post.id },
                })
              }
              onAuthorPress={(username) =>
                router.push({
                  pathname: "/profile/[username]",
                  params: { username },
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
