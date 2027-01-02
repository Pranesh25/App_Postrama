import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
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
  ArrowDown,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Clapperboard,
  Film,
  Flame,
  Lightbulb,
  MessageCircle,
  NotebookPen,
  Radio,
  RefreshCw,
  Settings,
  Trophy,
  User as UserIcon,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { FeedCompeteTicket } from "@/components/compete/FeedCompeteTicket";
import { PostCard } from "@/components/feed/PostCard";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import {
  DoodleBadges,
  DoodleBlog,
  DoodleChats,
  DoodleCompete,
  DoodleItch,
  DoodleJournal,
  DoodleLeaders,
  DoodleLive,
  DoodleReels,
  DoodleSettings,
  DoodleSpaces,
  DoodleTrending,
  DoodleVideos,
} from "@/components/ui/DoodleIcons";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchFollowingIds,
  listPilotPosts,
} from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { triggerHaptic } from "@/lib/utils/haptics";
import { isPostTrending } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

type FeedTab = "all" | "following" | "trending";

const QUICK_NAV_ITEMS = [
  { label: "Blog", route: "/blog", Icon: DoodleBlog, color: "#fa8231" },
  { label: "Journal", route: "/journal", Icon: DoodleJournal, color: "#c8a34b" },
  { label: "Live", route: "/live", Icon: DoodleLive, color: "#ef4444" },
  { label: "Videos", route: "/video", Icon: DoodleVideos, color: "#fa8231" },
  { label: "Clips", route: "/video/reels", Icon: DoodleReels, color: "#c8a34b" },
  { label: "Trending", route: "/trending", Icon: DoodleTrending, color: "#fa8231" },
  { label: "Compete", route: "/compete", Icon: DoodleCompete, color: "#c8a34b" },
  { label: "Leaders", route: "/leaderboards", Icon: DoodleLeaders, color: "#fa8231" },
  { label: "Badges", route: "/achievements", Icon: DoodleBadges, color: "#a855f7" },
  { label: "Itch", route: "/itch", Icon: DoodleItch, color: "#10b981" },
  { label: "Community", route: "/(tabs)/communities", Icon: DoodleSpaces, color: "#c8a34b" },
  { label: "Chats", route: "/(tabs)/messages", Icon: DoodleChats, color: "#fa8231" },
  { label: "Settings", route: "/(tabs)/settings", Icon: DoodleSettings, color: "#9e9890" },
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

  // Pull-to-refresh gesture state (gives mobile web Chrome/Safari a real animated arrow + spinner)
  const PULL_THRESHOLD = 68;
  const scrollOffsetRef = useRef(0);
  const pullStartYRef = useRef<number | null>(null);
  const pullThresholdHitRef = useRef(false);
  const [pullDistance, setPullDistance] = useState(0);
  const pullAnim = useRef(new Animated.Value(0)).current;
  const [showTopExtras, setShowTopExtras] = useState(true);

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
      const { data } = await (supabase as any)
        .from("competitions")
        .select("id, title, hashtags, prize_minor, start_date, end_date, starts_at, ends_at")
        .eq("is_draft", false)
        .is("published_at", null)
        .gte("end_date", new Date().toISOString().slice(0, 10))
        .order("start_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ?? null;
    },
    staleTime: 60_000,
  });

  // Live unread notifications count for the Bell badge
  const { data: unreadNotifCount = 0 } = useQuery({
    queryKey: ["unread-notifications", currentUserId],
    queryFn: async () => {
      if (!supabase || !currentUserId) return 0;
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", currentUserId)
        .eq("is_read", false);
      return count ?? 0;
    },
    enabled: Boolean(currentUserId),
  });

  useEffect(() => {
    if (!supabase || !currentUserId) return;
    const channel = supabase
      .channel(`feed-notif-badge-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${currentUserId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["unread-notifications", currentUserId] });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [currentUserId, queryClient]);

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
    Animated.timing(pullAnim, {
      toValue: 52,
      duration: 150,
      useNativeDriver: Platform.OS !== "web",
    }).start();
    try {
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
      if (currentUserId) {
        await queryClient.invalidateQueries({
          queryKey: ["following-ids", currentUserId],
        });
      }
    } finally {
      setRefreshing(false);
      setPullDistance(0);
      pullThresholdHitRef.current = false;
      Animated.spring(pullAnim, {
        toValue: 0,
        tension: 90,
        friction: 11,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
  };

  const handlePullStart = (e: any) => {
    if (refreshing || scrollOffsetRef.current > 2) return;
    pullStartYRef.current = e?.nativeEvent?.pageY ?? null;
    pullThresholdHitRef.current = false;
  };

  const handlePullMove = (e: any) => {
    if (refreshing || pullStartYRef.current === null || scrollOffsetRef.current > 2) {
      return;
    }
    const currY = e?.nativeEvent?.pageY ?? pullStartYRef.current;
    const raw = currY - pullStartYRef.current;
    if (raw <= 0) {
      setPullDistance(0);
      pullAnim.setValue(0);
      return;
    }
    const damped = Math.min(96, raw * 0.55);
    setPullDistance(damped);
    pullAnim.setValue(damped);
    if (damped >= PULL_THRESHOLD && !pullThresholdHitRef.current) {
      pullThresholdHitRef.current = true;
      triggerHaptic("light");
    } else if (damped < PULL_THRESHOLD && pullThresholdHitRef.current) {
      pullThresholdHitRef.current = false;
    }
  };

  const handlePullEnd = () => {
    if (pullStartYRef.current === null) return;
    pullStartYRef.current = null;
    if (pullDistance >= PULL_THRESHOLD && !refreshing) {
      void handleRefresh();
    } else {
      setPullDistance(0);
      pullThresholdHitRef.current = false;
      Animated.spring(pullAnim, {
        toValue: 0,
        tension: 100,
        friction: 11,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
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
      {/* Top Header — Doodled Zine (no Feed badge, no top-right Post button) */}
      <View
        className="flex-row items-center justify-between px-4 py-3"
        style={{
          borderBottomWidth: 1,
          borderStyle: "dashed",
          borderBottomColor: "#2e2c2a",
        }}
      >
        <View>
          <Text
            className="text-[22px] font-extrabold tracking-tight"
            style={{ color: "#f5f0e6" }}
          >
            Post<Text style={{ color: "#fa8231" }}>rama</Text>
          </Text>
          <Svg width={96} height={8} viewBox="0 0 96 8" style={{ marginTop: -2 }}>
            <Path
              d="M2 5 Q28 1 52 5 T94 3"
              fill="none"
              stroke="#fa8231"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          </Svg>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          {/* Notification Bell right beside Profile icon */}
          <Pressable
            onPress={() =>
              router.push(
                isAuthenticated
                  ? ("/notifications" as "/blog")
                  : ({ pathname: "/auth", params: { next: "/notifications" } } as unknown as "/blog")
              )
            }
            accessibilityLabel="Notifications"
            style={({ pressed }) => [
              {
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: "#161618",
                borderWidth: 1.2,
                borderColor: unreadNotifCount > 0 ? "#fa8231" : "#2e2c2a",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              },
              pressed && { opacity: 0.78 },
            ]}
          >
            <Bell
              size={17}
              color={unreadNotifCount > 0 ? "#fa8231" : "#f5f0e6"}
              strokeWidth={2}
            />
            {unreadNotifCount > 0 ? (
              <View
                style={{
                  position: "absolute",
                  top: -3,
                  right: -3,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: "#fa8231",
                  borderWidth: 1.5,
                  borderColor: "#000000",
                  paddingHorizontal: 3,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 9.5, fontWeight: "900", color: "#111111" }}>
                  {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                </Text>
              </View>
            ) : null}
          </Pressable>

          {/* Refresh button for quick tap-to-refresh on web & desktop */}
          {Platform.OS === "web" ? (
            <Pressable
              onPress={() => void handleRefresh()}
              accessibilityLabel="Refresh feed"
              style={({ pressed }) => [
                {
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: "#161618",
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  alignItems: "center",
                  justifyContent: "center",
                },
                pressed && { opacity: 0.78 },
              ]}
            >
              <RefreshCw size={14} color={refreshing ? "#fa8231" : "#9e9890"} />
            </Pressable>
          ) : null}

          {/* Round User Profile Icon wrapped in hand-drawn orange/gold scribble ring */}
          <Pressable
            onPress={() =>
              router.push(isAuthenticated ? "/(tabs)/profile" : "/auth")
            }
            accessibilityRole="button"
            accessibilityLabel={isAuthenticated ? "Open profile" : "Sign in"}
          style={({ pressed }) => [
            {
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            },
            pressed && { opacity: 0.78 },
          ]}
        >
          <Svg
            viewBox="0 0 48 48"
            width={44}
            height={44}
            style={{ position: "absolute", top: 0, left: 0 }}
          >
            <Path
              d="M24 3 C37 2 45 12 44 25 C43 37 33 46 21 44 C9 42 3 32 5 20 C7 8 15 4 27 5"
              fill="none"
              stroke="#fa8231"
              strokeWidth={1.9}
              strokeLinecap="round"
            />
            <Path
              d="M20 5 C34 4 44 14 42 27 C40 39 29 45 18 42"
              fill="none"
              stroke="#c8a34b"
              strokeWidth={1.2}
              strokeDasharray="5 3"
              strokeLinecap="round"
              opacity={0.85}
            />
          </Svg>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: "#161618",
              borderWidth: 1,
              borderColor: "#2e2c2a",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {isAuthenticated && user?.profile?.avatar_url ? (
              <Avatar
                size="sm"
                src={user.profile.avatar_url}
                fallback={user.profile.display_name ?? "U"}
              />
            ) : (
              <UserIcon size={17} color="#f5f0e6" strokeWidth={2} />
            )}
          </View>
        </Pressable>
        </View>
      </View>

      {/* Collapsible Quick-Nav Strip & Live Competition Ticket (hides when scrolling down, returns at top) */}
      {showTopExtras ? (
        <>
          {/* Quick-Nav Tactile Zine Icon Strip */}
          <View className="bg-background-dark">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 12,
            paddingVertical: 11,
            gap: 9,
            alignItems: "center",
          }}
        >
          {QUICK_NAV_ITEMS.map(({ label, route, Icon, color }, idx) => (
            <Pressable
              key={route}
              onPress={() => router.push(route as "/blog")}
              accessibilityRole="link"
              accessibilityLabel={label}
              style={({ pressed }) => [
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  backgroundColor: "#131315",
                  borderWidth: 1.3,
                  borderColor: "#2e2c2a",
                  paddingHorizontal: 12,
                  paddingVertical: 6.5,
                  shadowColor: idx < 4 ? color : "#c8a34b",
                  shadowOffset: { width: 2, height: 2 },
                  shadowOpacity: idx < 4 ? 0.28 : 0.14,
                  shadowRadius: 0,
                },
                pressed && { opacity: 0.78 },
              ]}
            >
              <Icon size={14} color={color} />
              <Text
                className="text-xs font-semibold"
                style={{ color: "#f5f0e6" }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Doodled Competition Ticket Hero — right below Quick-Nav icons & above For You */}
      {activeCompetition ? (
        <FeedCompeteTicket competition={activeCompetition} />
      ) : null}
        </>
      ) : null}

      {/* Feed Tabs with hand-drawn wavy orange underline */}
      <View className="flex-row bg-background-dark px-2 pt-1 pb-2">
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
              className="flex-1 items-center py-2"
            >
              <Text
                className="text-[13px]"
                style={{
                  color: active ? "#fa8231" : "#9e9890",
                  fontWeight: active ? "700" : "600",
                }}
              >
                {tab.label}
              </Text>
              <Svg
                width={52}
                height={6}
                viewBox="0 0 52 6"
                style={{ marginTop: 4, opacity: active ? 1 : 0 }}
              >
                <Path
                  d="M1 3 Q7 0 13 3 T25 3 T37 3 T51 3"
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
          contentContainerStyle={{
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            paddingBottom: 110,
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#fa8231"
            />
          }
          onTouchStart={Platform.OS === "web" ? handlePullStart : undefined}
          onTouchMove={Platform.OS === "web" ? handlePullMove : undefined}
          onTouchEnd={Platform.OS === "web" ? handlePullEnd : undefined}
          scrollEventThrottle={16}
          onScroll={(e) => {
            const y = e.nativeEvent.contentOffset.y;
            scrollOffsetRef.current = y;
            if (y > 48 && showTopExtras) setShowTopExtras(false);
            else if (y <= 12 && !showTopExtras) setShowTopExtras(true);
          }}
          ListHeaderComponent={
            <View>
              {/* Animated pull-to-refresh indicator (shows arrow rotating 180° -> spinner on release) */}
              {Platform.OS === "web" && (pullDistance > 4 || refreshing) ? (
                <Animated.View
                  style={{
                    height: pullAnim,
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: "#141416",
                      borderWidth: 1.2,
                      borderColor:
                        refreshing || pullDistance >= PULL_THRESHOLD
                          ? "#fa8231"
                          : "#2e2c2a",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: [
                        {
                          rotate:
                            !refreshing && pullDistance >= PULL_THRESHOLD
                              ? "180deg"
                              : "0deg",
                        },
                      ],
                    }}
                  >
                    {refreshing ? (
                      <ActivityIndicator size="small" color="#fa8231" />
                    ) : (
                      <ArrowDown
                        size={17}
                        color={pullDistance >= PULL_THRESHOLD ? "#fa8231" : "#f5f0e6"}
                      />
                    )}
                  </View>
                </Animated.View>
              ) : null}
              {isAuthenticated ? (
                <View
                  style={{
                    width: "100%",
                    maxWidth: 620,
                    alignSelf: "center",
                    paddingHorizontal: 16,
                    paddingTop: 10,
                    paddingBottom: 14,
                  }}
                >
                  <View style={{ position: "relative" }}>
                    {/* Gold hard-offset zine shadow */}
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
                        borderColor: "rgba(200,163,75,0.38)",
                        backgroundColor: "rgba(200,163,75,0.08)",
                      }}
                    />
                    <Pressable
                      onPress={() => router.push("/compose")}
                      style={({ pressed }) => [
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          borderRadius: 18,
                          borderWidth: 1.4,
                          borderColor: "#2e2c2a",
                          backgroundColor: "#131315",
                          paddingHorizontal: 14,
                          paddingVertical: 12,
                        },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Avatar
                        size="sm"
                        src={user?.profile?.avatar_url}
                        fallback={user?.profile?.display_name ?? "U"}
                      />
                      <Text
                        className="flex-1 text-[13px]"
                        style={{ color: "#8f8a84" }}
                      >
                        What's on your mind?
                      </Text>
                      <Text
                        style={{
                          color: "#c8a34b",
                          fontSize: 13,
                          fontWeight: "700",
                        }}
                      >
                        ✦
                      </Text>
                      <View
                        style={{
                          borderRadius: 999,
                          backgroundColor: "#fa8231",
                          paddingHorizontal: 14,
                          paddingVertical: 6,
                        }}
                      >
                        <Text
                          style={{
                            color: "#ffffff",
                            fontSize: 12,
                            fontWeight: "700",
                          }}
                        >
                          Post
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <View
              className="items-center px-6 py-16 gap-2"
              style={{ position: "relative" }}
            >
              <Svg
                width={260}
                height={110}
                viewBox="0 0 260 110"
                style={{ position: "absolute", top: 18, opacity: 0.25 }}
                pointerEvents="none"
              >
                <Path
                  d="M28 40 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
                  fill="#c8a34b"
                />
                <Path
                  d="M232 26 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z"
                  fill="#fa8231"
                />
                <Circle
                  cx={210}
                  cy={84}
                  r={4.5}
                  fill="none"
                  stroke="#fa8231"
                  strokeWidth={1.4}
                />
                <Path
                  d="M16 86 q12 -10 24 0 t24 0"
                  fill="none"
                  stroke="#e8dec8"
                  strokeWidth={1.3}
                  strokeLinecap="round"
                />
              </Svg>
              <Text
                className="text-base font-bold"
                style={{ color: "#f5f0e6" }}
              >
                No posts here yet
              </Text>
              <Text
                className="text-center text-sm"
                style={{ color: "#9e9890" }}
              >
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
                  params: { postId: item.slug || item.id },
                })
              }
              onCommentPress={() =>
                router.push({
                  pathname: "/post/[postId]",
                  params: { postId: item.slug || item.id },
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
