import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Clock,
  Flame,
  Gamepad2,
  Hash,
  Music,
  Newspaper,
  Palette,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchTrendingHashtags } from "@/lib/data/postRepository";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { id: "newest", label: "Fresh", icon: Clock },
  { id: "songs", label: "Songs", icon: Music },
  { id: "news", label: "News", icon: Newspaper },
  { id: "gaming", label: "Gaming", icon: Gamepad2 },
  { id: "artist", label: "Artist", icon: Palette },
] as const;

/**
 * Phase 3 — Mobile refactor of twttr-clone-central/src/pages/Trending.tsx.
 */
export default function TrendingScreen() {
  const [activeCategory, setActiveCategory] = useState<string>("newest");

  const { data: res, isLoading } = useQuery({
    queryKey: ["trending-hashtags"],
    queryFn: fetchTrendingHashtags,
  });

  const tags = res?.data ?? [];

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Flame size={18} color="#fa8231" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Trending
        </Text>
      </View>

      {/* Category Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="max-h-14 border-b border-border dark:border-border-dark"
        contentContainerClassName="flex-row items-center gap-2 px-4 py-2.5"
      >
        {CATEGORIES.map(({ id, label, icon: Icon }) => {
          const active = activeCategory === id;
          return (
            <Pressable
              key={id}
              onPress={() => setActiveCategory(id)}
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
                  "text-xs font-medium",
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
        ) : tags.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No trending topics yet.
          </Text>
        ) : (
          tags.map((item, idx) => (
            <Pressable
              key={item.id}
              onPress={() =>
                router.push({
                  pathname: "/hashtag/[tag]",
                  params: { tag: item.tag },
                })
              }
              className="flex-row items-center justify-between rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-4 py-4 active:opacity-80"
            >
              <View className="flex-row items-center gap-3">
                <Text className="w-6 text-sm font-bold text-primary">
                  {idx + 1}
                </Text>
                <View>
                  <Text className="text-base font-semibold text-foreground dark:text-foreground-dark">
                    #{item.tag}
                  </Text>
                  <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                    {item.usage_count}{" "}
                    {item.usage_count === 1 ? "post" : "posts"} ·{" "}
                    {activeCategory}
                  </Text>
                </View>
              </View>
              <Hash size={18} color="#fa8231" />
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
