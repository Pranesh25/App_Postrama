import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, CheckCircle2, Eye, Lightbulb } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { listItches } from "@/lib/data/contentRepository";
import { cn } from "@/lib/utils";

const CATEGORIES = ["All", "Tech", "Design", "Growth", "Product"] as const;

export default function ItchScreen() {
  const [cat, setCat] = useState<string>("All");

  const { data: itches = [], isLoading, error } = useQuery({
    queryKey: ["itches", cat],
    queryFn: () => listItches(cat),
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
        <Lightbulb size={18} color="#fa8231" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          The Itch
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="max-h-14 border-b border-border dark:border-border-dark"
        contentContainerClassName="flex-row items-center gap-2 px-4 py-2.5"
      >
        {CATEGORIES.map((c) => (
          <Pressable
            key={c}
            onPress={() => setCat(c)}
            className={cn(
              "rounded-full border px-3.5 py-1.5",
              cat === c
                ? "border-primary bg-primary"
                : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
            )}
          >
            <Text
              className={cn(
                "text-xs font-semibold",
                cat === c
                  ? "text-white"
                  : "text-foreground dark:text-foreground-dark"
              )}
            >
              {c}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
        <View className="rounded-2xl border border-featured-border bg-featured-bg p-4">
          <Text className="text-xs font-semibold uppercase tracking-wider text-featured-gold">
            Community Problem Solving
          </Text>
          <Text className="mt-1 text-sm text-featured-fg">
            Got a problem? Explore real builder itches and help solve them.
          </Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load itches."}
          </Text>
        ) : itches.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No itches posted in {cat} yet.
          </Text>
        ) : (
          itches.map((itch) => (
            <Pressable
              key={itch.id}
              onPress={() =>
                router.push({
                  pathname: "/itch/[itchId]",
                  params: { itchId: itch.id },
                })
              }
              className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-1.5 active:opacity-85"
            >
              <View className="flex-row items-center gap-2">
                <View className="rounded-full bg-primary/15 px-2 py-0.5">
                  <Text className="text-[10px] font-semibold text-primary">
                    {itch.category}
                  </Text>
                </View>
                {itch.status === "solved" ? (
                  <View className="flex-row items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5">
                    <CheckCircle2 size={10} color="#10b981" />
                    <Text className="text-[10px] font-semibold text-emerald-500">
                      Solved
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                {itch.title}
              </Text>
              <Text className="text-xs leading-4 text-muted-foreground dark:text-muted-foreground-dark">
                {itch.description}
              </Text>

              <View className="flex-row items-center justify-between pt-1">
                <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                  {itch.is_anonymous || !itch.author
                    ? "Anonymous"
                    : `@${itch.author.username}`}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Eye size={12} color="#94a3b8" />
                  <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                    {itch.views} views
                  </Text>
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
