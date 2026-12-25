import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Eye, Radio, Video } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { listLiveStreams } from "@/lib/data/liveRepository";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

const CATEGORIES = ["All", "Tech", "Design", "Chat", "Music", "Gaming"] as const;

/**
 * Phase 6 — Mobile Live directory.
 * WebRTC broadcasting/playback (@livekit/react-native) requires a custom native
 * dev build; Quick View / Expo Go / Web show a clean preview & chat room.
 */
export default function LiveDirectoryScreen() {
  const [cat, setCat] = useState<string>("All");

  const { data: streams = [] } = useQuery({
    queryKey: ["live-streams", cat],
    queryFn: () => listLiveStreams(cat),
  });

  const handleGoLive = () => {
    Alert.alert(
      "Custom Dev Build Required",
      "Broadcasting via LiveKit WebRTC requires installing @livekit/react-native in an EAS custom dev build (not supported in Expo Go / Lovable Quick View)."
    );
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)/search")
            }
            className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          >
            <ArrowLeft size={20} color="#fa8231" />
          </Pressable>
          <Radio size={18} color="#ef4444" />
          <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
            Live
          </Text>
        </View>

        <Button size="sm" onPress={handleGoLive}>
          <Video size={14} color="#ffffff" />
          <Text className="text-xs font-semibold text-white">Go Live</Text>
        </Button>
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
          <Text className="text-[11px] font-semibold uppercase tracking-wider text-featured-gold">
            LiveKit WebRTC
          </Text>
          <Text className="mt-1 text-xs leading-5 text-featured-fg/90">
            Live rooms and chat connect directly to Supabase. Native WebRTC
            video attaches when you add @livekit/react-native in a dev build.
          </Text>
        </View>

        {streams.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No live streams right now.
          </Text>
        ) : null}

        {streams.map((stream) => (
          <Pressable
            key={stream.id}
            onPress={() =>
              router.push({
                pathname: "/live/[streamId]",
                params: { streamId: stream.id },
              })
            }
            className="overflow-hidden rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark active:opacity-85"
          >
            <View className="h-36 items-center justify-center bg-[#121212] relative">
              <Radio
                size={34}
                color={stream.is_active ? "#ef4444" : "#64748b"}
              />
              <View className="absolute left-3 top-3 flex-row items-center gap-1.5 rounded-full bg-black/80 px-2.5 py-1">
                <View
                  className={cn(
                    "h-2 w-2 rounded-full",
                    stream.is_active ? "bg-red-500" : "bg-slate-400"
                  )}
                />
                <Text className="text-[10px] font-bold uppercase text-white">
                  {stream.is_active ? "Live" : "Replay"}
                </Text>
              </View>

              <View className="absolute right-3 top-3 flex-row items-center gap-1 rounded-full bg-black/80 px-2.5 py-1">
                <Eye size={11} color="#ffffff" />
                <Text className="text-[10px] font-semibold text-white">
                  {stream.is_active ? stream.viewer_count : stream.total_views}
                </Text>
              </View>
            </View>

            <View className="flex-row items-start gap-3 p-3.5">
              <Avatar
                size="sm"
                src={stream.host.avatar_url}
                fallback={stream.host.display_name}
              />
              <View className="flex-1">
                <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                  {stream.title}
                </Text>
                <Text className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  {stream.host.display_name} · {stream.category} ·{" "}
                  {formatRelativeTime(stream.started_at)}
                </Text>
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
