import React, { useEffect, useState } from "react";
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
  Ban,
  Globe,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  ScrollText,
  ShieldAlert,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CommunityChatPanel } from "@/components/community/CommunityChatPanel";
import { EditCommunityModal } from "@/components/community/EditCommunityModal";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import {
  fetchCommunityDetail,
  toggleCommunityMembership,
} from "@/lib/data/communityRepository";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

type CommunityTab = "feed" | "chat" | "rules";

export default function CommunityDetailScreen() {
  const { communityId } = useLocalSearchParams<{ communityId: string }>();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const viewerId = user?.id ?? null;
  const [joining, setJoining] = useState(false);
  const [activeTab, setActiveTab] = useState<CommunityTab>("feed");
  const [editOpen, setEditOpen] = useState(false);

  const { data: detail, isLoading } = useQuery({
    queryKey: ["community-detail", communityId, viewerId],
    queryFn: () => fetchCommunityDetail(communityId || "", viewerId),
    enabled: Boolean(communityId),
  });

  useEffect(() => {
    if (typeof document !== "undefined" && detail?.community?.name) {
      document.title = `${detail.community.name} — Community | Postrama`;
    }
  }, [detail?.community?.name]);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/communities");
  };

  const handleJoinToggle = async () => {
    if (!detail?.community) return;
    if (!viewerId || !isAuthenticated) {
      router.push({
        pathname: "/auth",
        params: { next: `/community/${detail.community.slug || detail.community.id}` },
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
      await queryClient.invalidateQueries({ queryKey: ["community-detail"] });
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
        <Button onPress={handleBack}>Go back</Button>
      </SafeAreaView>
    );
  }

  const isPrivate = comm.visibility === "private";
  const isOwner = Boolean(viewerId && comm.created_by === viewerId);
  const canPost = Boolean(isOwner || comm.is_member) && !comm.is_banned;
  const rules = comm.rules ?? [];

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
      {/* Header */}
      <View className="flex-row items-center justify-between gap-2 border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-row items-center gap-2.5 flex-1">
          <Pressable
            onPress={handleBack}
            className="h-9 w-9 items-center justify-center rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark"
          >
            <ArrowLeft size={18} color="#fa8231" />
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

        <View className="flex-row items-center gap-2">
          {isOwner ? (
            <Pressable
              onPress={() => setEditOpen(true)}
              className="h-8 w-8 items-center justify-center rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark"
            >
              <Pencil size={14} color="#c8a34b" />
            </Pressable>
          ) : null}
          {!isOwner ? (
            <Button
              variant={comm.is_member ? "outline" : "default"}
              size="sm"
              loading={joining}
              onPress={handleJoinToggle}
            >
              {comm.is_member ? "Leave" : "Join"}
            </Button>
          ) : null}
        </View>
      </View>

      <ScrollView className="flex-1">
        {/* Banned Community Banner (ported from old_web BannedCommunityBanner.tsx) */}
        {comm.is_banned ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              backgroundColor: "rgba(239,68,68,0.14)",
              borderBottomWidth: 1,
              borderBottomColor: "#7f1d1d",
              paddingHorizontal: 16,
              paddingVertical: 12,
            }}
          >
            <Ban size={18} color="#fca5a5" />
            <Text style={{ flex: 1, fontSize: 12.5, color: "#fca5a5", fontWeight: "600" }}>
              This community has been restricted for violating Postrama guidelines.
            </Text>
          </View>
        ) : null}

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

          <View className="flex-row items-center gap-2.5 pt-1 flex-wrap">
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

            {canPost ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/compose",
                    params: { communityId: comm.id },
                  })
                }
                className="flex-row items-center gap-1.5 rounded-full bg-primary px-3 py-1 active:opacity-80"
              >
                <Plus size={13} color="#000000" />
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#000000" }}>
                  New Post
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Feed / Chat / Rules Tabs */}
        <View
          style={{
            flexDirection: "row",
            borderBottomWidth: 1,
            borderBottomColor: "#22201e",
            paddingHorizontal: 12,
            paddingVertical: 8,
            gap: 8,
          }}
        >
          {(
            [
              ["feed", "Feed", Users],
              ["chat", "Chat", MessageCircle],
              ["rules", `Rules (${rules.length})`, ScrollText],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = activeTab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setActiveTab(key)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  borderWidth: 1.2,
                  borderColor: active ? "#fa8231" : "#2e2c2a",
                  backgroundColor: active ? "rgba(250,130,49,0.14)" : "#131315",
                }}
              >
                <Icon size={13} color={active ? "#fa8231" : "#9e9890"} />
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: "700",
                    color: active ? "#fa8231" : "#9e9890",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Tab Body */}
        {activeTab === "rules" ? (
          <View className="p-4 gap-3">
            {rules.length === 0 ? (
              <View className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-6 items-center gap-2">
                <ScrollText size={22} color="#9e9890" />
                <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark text-center">
                  {isOwner
                    ? "No rules yet. Tap the edit icon in the header to add community rules."
                    : "No specific rules posted yet. Follow Postrama community guidelines."}
                </Text>
              </View>
            ) : (
              rules.map((rule, idx) => (
                <View
                  key={`${idx}-${rule}`}
                  className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 flex-row gap-3 items-start"
                >
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: "rgba(250,130,49,0.16)",
                      borderWidth: 1,
                      borderColor: "#fa8231",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "800", color: "#fa8231" }}>
                      {idx + 1}
                    </Text>
                  </View>
                  <Text className="flex-1 text-sm leading-5 text-foreground dark:text-foreground-dark">
                    {rule}
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : activeTab === "chat" ? (
          detail.canRead ? (
            <CommunityChatPanel
              communityId={comm.id}
              currentUserId={viewerId}
              canPost={canPost}
              isOwner={isOwner}
              onJoinPrompt={handleJoinToggle}
            />
          ) : (
            <View className="p-6 items-center gap-3">
              <Lock size={22} color="#c8a34b" />
              <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark text-center">
                Join this private community to access live chat.
              </Text>
              <Button size="sm" onPress={handleJoinToggle} loading={joining}>
                Join Community
              </Button>
            </View>
          )
        ) : !detail.canRead ? (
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
          <View className="items-center px-6 py-12 gap-3">
            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
              No discussions yet in this community.
            </Text>
            {canPost ? (
              <Button
                size="sm"
                onPress={() =>
                  router.push({ pathname: "/compose", params: { communityId: comm.id } })
                }
              >
                Start first discussion
              </Button>
            ) : null}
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
                  params: { postId: post.slug || post.id },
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

      {isOwner ? (
        <EditCommunityModal
          visible={editOpen}
          onClose={() => setEditOpen(false)}
          community={comm}
        />
      ) : null}
    </SafeAreaView>
  );
}
