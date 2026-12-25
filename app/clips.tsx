import React, { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Film, Heart, Play } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { listClips } from "@/lib/data/contentRepository";
import { formatViewCount } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

const CATEGORIES = ["all", "newest", "songs", "news", "artist"] as const;

export default function ClipsScreen() {
  const [cat, setCat] = useState<string>("all");

  const { data: clips = [], isLoading, error } = useQuery({
    queryKey: ["clips", cat],
    queryFn: () => listClips(cat),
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
        <Film size={18} color="#fa8231" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Clips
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
                "text-xs font-semibold capitalize",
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
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load clips."}
          </Text>
        ) : clips.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No clips published yet.
          </Text>
        ) : (
          clips.map((clip) => (
          <Pressable
            key={clip.id}
            onPress={() =>
              Alert.alert(
                clip.title,
                "Native video playback (expo-video) attaches in the media dev-build step."
              )
            }
            className="overflow-hidden rounded-2xl border border-featured-border bg-featured-bg active:opacity-85"
          >
            <View className="aspect-video items-center justify-center bg-[#141414]">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/90">
                <Play size={24} color="#ffffff" fill="#ffffff" />
              </View>
              <View className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5">
                <Text className="text-[11px] font-semibold text-white">
                  {Math.floor(clip.duration_seconds / 60)}:
                  {String(clip.duration_seconds % 60).padStart(2, "0")}
                </Text>
              </View>
            </View>
            <View className="p-3.5 gap-1">
              <Text className="text-sm font-bold text-featured-fg">
                {clip.title}
              </Text>
              <View className="flex-row items-center justify-between">
                <Text className="text-xs text-[#a8a29e]">
                  @{clip.author.username} · {formatViewCount(clip.views)} views
                </Text>
                <View className="flex-row items-center gap-1">
                  <Heart size={12} color="#fa8231" />
                  <Text className="text-xs text-featured-fg">{clip.likes}</Text>
                </View>
              </View>
            </View>
          </Pressable>
        ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
