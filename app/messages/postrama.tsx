import React, { useEffect } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { ArrowLeft, ExternalLink, Megaphone, Sparkles } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/integrations/supabase/client";
import { listPlatformMessages } from "@/lib/data/batch2Repository";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

export default function PostramaChatScreen() {
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading, error } = useQuery({
    queryKey: ["platform-messages"],
    queryFn: listPlatformMessages,
  });

  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel("platform-messages-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "platform_messages" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["platform-messages"] });
        }
      )
      .subscribe();
    return () => {
      supabase?.removeChannel(channel);
    };
  }, [queryClient]);

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark bg-card dark:bg-card-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/messages")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Image
          source={require("../../assets/postrama-logo.png")}
          style={{ width: 40, height: 40, borderRadius: 20 }}
          resizeMode="contain"
        />
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
              Postrama
            </Text>
            <View className="flex-row items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5">
              <Sparkles size={10} color="#fa8231" />
              <Text className="text-[10px] font-bold text-primary">Official</Text>
            </View>
          </View>
          <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
            Platform updates & announcements
          </Text>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4 max-w-2xl self-center w-full">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load announcements."}
          </Text>
        ) : messages.length === 0 ? (
          <View className="items-center gap-2 py-16">
            <Megaphone size={40} color="#64748b" />
            <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
              No messages yet
            </Text>
            <Text className="text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
              Official updates from Postrama will appear here.
            </Text>
          </View>
        ) : (
          messages.map((msg) => (
            <View key={msg.id} className="flex-row items-start gap-2.5 max-w-[90%]">
              <Image
                source={require("../../assets/postrama-logo.png")}
                style={{ width: 32, height: 32, borderRadius: 16, marginTop: 4 }}
                resizeMode="contain"
              />
              <View className="flex-1 gap-1">
                <View className="rounded-2xl rounded-tl-sm border border-primary/25 bg-primary/10 px-4 py-3 gap-1.5">
                  {msg.title ? (
                    <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                      {msg.title}
                    </Text>
                  ) : null}
                  <Text className="text-sm leading-5 text-foreground dark:text-foreground-dark">
                    {msg.content}
                  </Text>
                  {msg.link && msg.link !== "/feed" ? (
                    <Pressable
                      onPress={() => router.push(msg.link as Href)}
                      className="flex-row items-center gap-1 pt-1"
                    >
                      <ExternalLink size={12} color="#fa8231" />
                      <Text className="text-xs font-semibold text-primary">
                        View details
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text className="ml-1 text-[10px] text-muted-foreground dark:text-muted-foreground-dark">
                  {formatRelativeTime(msg.created_at)}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <View className="border-t border-border dark:border-border-dark bg-card/50 dark:bg-card-dark/50 py-3 px-4 items-center">
        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark text-center">
          This is an official broadcast channel. You cannot reply here.
        </Text>
      </View>
    </SafeAreaView>
  );
}
