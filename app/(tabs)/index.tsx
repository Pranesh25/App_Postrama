import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  Clapperboard,
  Flame,
  Lightbulb,
  LogIn,
  MessageCircle,
  NotebookPen,
  PenSquare,
  Radio,
  RefreshCw,
  Settings,
  Trophy,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PostCard } from "@/components/feed/PostCard";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchFollowingIds,
  listPilotPosts,
} from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { isPostTrending } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

type FeedTab = "all" | "following" | "trending";

const QUICK_NAV_ITEMS = [
  { label: "Blog", route: "/blog", Icon: BookOpen, color: "#fa8231" },
  { label: "Journal", route: "/journal", Icon: NotebookPen, color: "#c8a34b" },
  { label: "Live", route: "/live", Icon: Radio, color: "#ef4444" },
  { label: "Clips", route: "/clips", Icon: Clapperboard, color: "#fa8231" },
  { label: "Trending", route: "/trending", Icon: Flame, color: "#f97316" },
  { label: "Compete", route: "/compete", Icon: Trophy, color: "#eab308" },
  { label: "Leaders", route: "/leaderboards", Icon: BarChart3, color: "#3b82f6" },
  { label: "Badges", route: "/achievements", Icon: Award, color: "#a855f7" },
  { label: "Itch", route: "/itch", Icon: Lightbulb, color: "#10b981" },
  { label: "Spaces", route: "/(tabs)/communities", Icon: Users, color: "#fa8231" },
  { label: "Chats", route: "/(tabs)/messages", Icon: MessageCircle, color: "#0ea5e9" },
  { label: "Settings", route: "/(tabs)/settings", Icon: Settings, color: "#64748b" },
] as const;

/**
 * 1-to-1 mobile refactor of twttr-clone-central/src/pages/Feed.tsx.
 * Live Supabase feed only — honest loading, empty, and error + retry states.
 */
export default function FeedScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const [activeTab, setActiveTab] = useState<FeedTab>("all");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Postrama — Feed";
    }
  }, []);

  const {
    data: postsRes,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["pilot-posts", currentUserId],
    queryFn: () => listPilotPosts(currentUserId || null),
  });

  const { data: followingIds = [] } = useQuery({
    queryKey: ["following-ids", currentUserId],
    queryFn: () => fetchFollowingIds(currentUserId || null),
    enabled: Boolean(currentUserId),
  });

  const { data: activeCompetition } = useQuery({
    queryKey: ["feed-active-competition"],
    queryFn: async () => {
      if (!supabase) return null;
      const { data } = await supabase
        .from("competitions")
        .select("id, title, hashtags, end_date")
        .is("published_at", null)
        .gte("end_date", new Date().toISOString())
        .order("start_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ?? null;
    },
    staleTime: 60_000,
  });

  const rawPosts = postsRes?.data ?? [];

  const visiblePosts = useMemo(() => {
    if (activeTab === "following") {
      return rawPosts.filter(
        (p) => followingIds.includes(p.user_id) || p.user_id === currentUserId
      );
    }
    if (activeTab === "trending") {
      return [...rawPosts].sort((a, b) => {
        const scoreA =
          a.likes.length + a.comments.length * 2 + a.shares.length * 3;
        const scoreB =
          b.likes.length + b.comments.length * 2 + b.shares.length * 3;
        const trendA = isPostTrending(
          a.likes.length,
          a.comments.length,
          a.shares.length,
          a.created_at
        )
          ? 100
          : 0;
        const trendB = isPostTrending(
          b.likes.length,
          b.comments.length,
          b.shares.length,
          b.created_at
        )
          ? 100
          : 0;
        return scoreB + trendB - (scoreA + trendA);
      });
    }
    return rawPosts;
  }, [rawPosts, activeTab, followingIds, currentUserId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
    if (currentUserId) {
      await queryClient.invalidateQueries({
        queryKey: ["following-ids", currentUserId],
      });
    }
    setRefreshing(false);
  };

  const handleTagOrMention = (label: string) => {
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
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      {/* Top Header */}
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-row items-center gap-2">
          <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
            Post<Text className="text-primary">rama</Text>
          </Text>
          <View className="rounded-full bg-primary/15 px-2.5 py-0.5">
            <Text className="text-[11px] font-bold text-primary">Feed</Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          {!isAuthenticated ? (
            <Button
              variant="outline"
              size="sm"
              onPress={() => router.push("/auth")}
            >
              <LogIn size={14} color="#fa8231" />
              <Text className="text-xs font-semibold text-primary">Sign In</Text>
            </Button>
          ) : null}

          <Button size="sm" onPress={() => router.push("/compose")}>
            <PenSquare size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-white">Post</Text>
          </Button>
        </View>
      </View>

      {/* Quick-Nav Icon Strip (Blog, Journal, Live, Clips, etc.) */}
      <View className="border-b border-border dark:border-border-dark bg-background dark:bg-background-dark">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: 8,
            alignItems: "center",
          }}
        >
          {QUICK_NAV_ITEMS.map(({ label, route, Icon, color }) => (
            <Pressable
              key={route}
              onPress={() => router.push(route as "/blog")}
              className="flex-row items-center gap-1.5 rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3 py-1.5 active:opacity-75"
              accessibilityRole="link"
              accessibilityLabel={label}
            >
              <Icon size={14} color={color} />
              <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
                {label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Feed Tabs */}
      <View className="flex-row border-b border-border dark:border-border-dark bg-background dark:bg-background-dark">
        {(
          [
            { id: "all", label: "For You" },
            { id: "following", label: "Following" },
            { id: "trending", label: "Trending" },
          ] as { id: FeedTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              className="flex-1 items-center py-3"
            >
              <Text
                className={cn(
                  "text-sm",
                  active
                    ? "font-bold text-primary"
                    : "font-medium text-muted-foreground dark:text-muted-foreground-dark"
                )}
              >
                {tab.label}
              </Text>
              <View
                className={cn(
                  "mt-1.5 h-0.5 w-12 rounded-full",
                  active ? "bg-primary" : "bg-transparent"
                )}
              />
            </Pressable>
          );
        })}
      </View>

      {/* Posts List */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#fa8231" />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-6 gap-3">
          <AlertCircle size={32} color="#ef4444" />
          <Text className="text-center text-base font-semibold text-foreground dark:text-foreground-dark">
            Couldn't load live feed
          </Text>
          <Text className="text-center text-xs leading-5 text-muted-foreground dark:text-muted-foreground-dark">
            {error instanceof Error
              ? error.message
              : "Check your connection to Postrama's Supabase backend and try again."}
          </Text>
          <Button size="sm" onPress={() => refetch()} className="mt-1">
            <RefreshCw size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-white">Retry</Text>
          </Button>
        </View>
      ) : (
        <FlatList
          data={visiblePosts}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#fa8231"
            />
          }
          ListHeaderComponent={
            <View>
              {activeCompetition ? (
                <Pressable
                  onPress={() => router.push("/compete")}
                  className="mx-4 mt-3 flex-row items-center gap-3 rounded-2xl border border-featured-border bg-featured-bg px-4 py-3 active:opacity-85"
                >
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/20">
                    <Trophy size={16} color="#c8a34b" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold uppercase tracking-wider text-featured-fg">
                      Live competition
                    </Text>
                    <Text
                      className="text-sm font-bold"
                      style={{ color: "#f5f0e6" }}
                      numberOfLines={1}
                    >
                      {activeCompetition.title}
                    </Text>
                  </View>
                  <Text className="text-xs font-bold text-primary">Join →</Text>
                </Pressable>
              ) : null}

              {isAuthenticated ? (
                <Pressable
                  onPress={() => router.push("/compose")}
                  className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3 active:opacity-80"
                >
                  <Avatar
                    size="sm"
                    src={user?.profile?.avatar_url}
                    fallback={user?.profile?.display_name ?? "U"}
                  />
                  <Text className="flex-1 text-sm text-muted-foreground dark:text-muted-foreground-dark">
                    What's on your mind?
                  </Text>
                  <View className="rounded-full bg-primary/15 px-3 py-1">
                    <Text className="text-xs font-semibold text-primary">
                      Post
                    </Text>
                  </View>
                </Pressable>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <View className="items-center px-6 py-16 gap-2">
              <Text className="text-base font-semibold text-foreground dark:text-foreground-dark">
                No posts here yet
              </Text>
              <Text className="text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                {activeTab === "following" && !isAuthenticated
                  ? "Sign in to see posts from creators you follow."
                  : "Follow more creators or publish a new post."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <PostCard
              post={item}
              currentUserId={currentUserId}
              onCardPress={() =>
                router.push({
                  pathname: "/post/[postId]",
                  params: { postId: item.id },
                })
              }
              onCommentPress={() =>
                router.push({
                  pathname: "/post/[postId]",
                  params: { postId: item.id },
                })
              }
              onAuthorPress={(username) =>
                router.push({
                  pathname: "/profile/[username]",
                  params: { username },
                })
              }
              onTagOrMentionPress={handleTagOrMention}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}
