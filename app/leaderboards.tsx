import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Flame,
  Heart,
  MessageCircle,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { fetchLeaderboard } from "@/lib/data/contentRepository";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "active", label: "Active", icon: Flame },
  { id: "loved", label: "Loved", icon: Heart },
  { id: "rising", label: "Rising", icon: TrendingUp },
  { id: "engagers", label: "Replies", icon: MessageCircle },
  { id: "inviters", label: "Inviters", icon: Users },
] as const;

export default function LeaderboardsScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("active");
  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["leaderboard", tab],
    queryFn: () => fetchLeaderboard(tab),
  });

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/search")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Trophy size={18} color="#c8a34b" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Leaderboards
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="max-h-14 border-b border-border dark:border-border-dark"
        contentContainerClassName="flex-row items-center gap-2 px-4 py-2.5"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <Pressable
              key={id}
              onPress={() => setTab(id)}
              className={cn(
                "flex-row items-center gap-1.5 rounded-full border px-3 py-1.5",
                active
                  ? "border-primary bg-primary"
                  : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
              )}
            >
              <Icon size={13} color={active ? "#ffffff" : "#64748b"} />
              <Text
                className={cn(
                  "text-xs font-semibold",
                  active
                    ? "text-white"
                    : "text-foreground dark:text-foreground-dark"
                )}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load leaderboard."}
          </Text>
        ) : rows.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No rankings available yet.
          </Text>
        ) : (
          rows.map((row) => (
          <Pressable
            key={row.user.id}
            onPress={() =>
              router.push({
                pathname: "/profile/[username]",
                params: { username: row.user.username },
              })
            }
            className={cn(
              "flex-row items-center gap-3 rounded-2xl border p-4 active:opacity-85",
              row.rank === 1
                ? "border-featured-border bg-featured-bg"
                : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
            )}
          >
            <Text
              className={cn(
                "w-7 text-lg font-bold",
                row.rank === 1 ? "text-featured-gold" : "text-primary"
              )}
            >
              #{row.rank}
            </Text>
            <Avatar
              size="md"
              src={row.user.avatar_url}
              fallback={row.user.display_name}
            />
            <View className="flex-1">
              <Text
                className={cn(
                  "text-sm font-bold",
                  row.rank === 1
                    ? "text-featured-fg"
                    : "text-foreground dark:text-foreground-dark"
                )}
              >
                {row.user.display_name}
              </Text>
              <Text
                className={cn(
                  "text-xs",
                  row.rank === 1
                    ? "text-[#a8a29e]"
                    : "text-muted-foreground dark:text-muted-foreground-dark"
                )}
              >
                @{row.user.username}
              </Text>
            </View>
            <View className="items-end">
              <Text
                className={cn(
                  "text-base font-bold",
                  row.rank === 1 ? "text-featured-gold" : "text-primary"
                )}
              >
                {row.score}
              </Text>
              <Text className="text-[10px] text-muted-foreground dark:text-muted-foreground-dark">
                {row.metricLabel}
              </Text>
            </View>
          </Pressable>
        ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
