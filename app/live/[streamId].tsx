import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { ArrowLeft, Eye, Heart, Radio, Send } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  fetchLiveChat,
  fetchLiveStreamById,
  sendLiveChatMessage,
} from "@/lib/data/liveRepository";
import { useAuth } from "@/providers/AuthProvider";
import { cn } from "@/lib/utils";

/**
 * Phase 6 — Live stream room with graceful Quick View / WebRTC fallback
 * and working interactive live chat.
 */
export default function LiveStreamRoomScreen() {
  const { streamId } = useLocalSearchParams<{ streamId: string }>();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";

  const [msg, setMsg] = useState("");
  const [hearts, setHearts] = useState(0);
  const [sending, setSending] = useState(false);

  const { data: stream, isLoading } = useQuery({
    queryKey: ["live-stream", streamId],
    queryFn: () => fetchLiveStreamById(streamId || ""),
    enabled: Boolean(streamId),
  });

  const { data: chat = [] } = useQuery({
    queryKey: ["live-chat", streamId],
    queryFn: () => fetchLiveChat(streamId || ""),
    enabled: Boolean(streamId),
  });

  const handleSend = async () => {
    const trimmed = msg.trim();
    if (!trimmed || !streamId || sending) return;
    if (!isAuthenticated || !currentUserId) {
      router.push("/auth");
      return;
    }
    setSending(true);
    try {
      await sendLiveChatMessage(streamId, currentUserId, trimmed);
      setMsg("");
      await queryClient.invalidateQueries({ queryKey: ["live-chat", streamId] });
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-featured-bg">
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-featured-border px-4 py-3">
        <View className="flex-1 flex-row items-center gap-3">
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/live" as Href)
            }
            className="h-9 w-9 items-center justify-center rounded-full border border-featured-border active:opacity-70"
          >
            <ArrowLeft size={18} color="#e8dec8" />
          </Pressable>
          <View className="flex-1">
            <Text numberOfLines={1} className="text-sm font-bold text-featured-fg">
              {stream?.title || "Live Stream"}
            </Text>
            <Text className="text-[11px] text-[#a8a29e]">
              @{stream?.host.username || "host"}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1.5 rounded-full bg-black/80 px-2.5 py-1">
          <Eye size={12} color="#ef4444" />
          <Text className="text-xs font-semibold text-white">
            {stream?.viewer_count ?? 0}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#fa8231" />
          </View>
        ) : !stream ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-base font-semibold text-featured-fg">
              Stream not found
            </Text>
          </View>
        ) : (
          <>
            {/* Stage (Quick View / Expo Go WebRTC fallback) */}
            <View className="aspect-video max-h-[260px] w-full items-center justify-center border-b border-featured-border bg-black px-6 gap-2.5">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-red-500/15 border border-red-500/40">
                <Radio size={28} color="#ef4444" />
              </View>
              <Text className="text-center text-sm font-bold text-featured-fg">
                {stream.is_active ? "LiveKit WebRTC Stage" : "Stream Replay"}
              </Text>
              <Text className="text-center text-xs leading-5 text-[#a8a29e]">
                Video transport uses @livekit/react-native in a custom EAS dev
                build. Live chat & reactions work right here in Quick View.
              </Text>
              <Pressable
                onPress={() => setHearts((h) => h + 1)}
                className="mt-1 flex-row items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 active:opacity-80"
              >
                <Heart size={14} color="#ffffff" fill="#ffffff" />
                <Text className="text-xs font-bold text-white">
                  Cheer {hearts > 0 ? `(${hearts})` : ""}
                </Text>
              </Pressable>
            </View>

            {/* Live Chat Feed */}
            <ScrollView className="flex-1" contentContainerClassName="p-4 gap-2.5">
              <Text className="text-[11px] font-semibold uppercase tracking-wider text-featured-gold">
                Live Chat ({chat.length})
              </Text>
              {chat.map((c) => (
                <View
                  key={c.id}
                  className="rounded-xl border border-featured-border bg-[#141414] px-3 py-2"
                >
                  <Text className="text-xs text-featured-fg">
                    <Text className="font-bold text-primary">@{c.sender} </Text>
                    {c.content}
                  </Text>
                </View>
              ))}
            </ScrollView>

            {/* Chat Input */}
            <View className="flex-row items-center gap-2 border-t border-featured-border px-4 py-2.5">
              <TextInput
                value={msg}
                onChangeText={setMsg}
                placeholder="Say something in chat..."
                placeholderTextColor="#737373"
                onSubmitEditing={handleSend}
                className="flex-1 rounded-full border border-[#2a2a2a] bg-black px-4 py-2.5 text-sm text-featured-fg"
              />
              <Pressable
                onPress={handleSend}
                disabled={!msg.trim() || sending}
                className={cn(
                  "h-10 w-10 items-center justify-center rounded-full bg-primary",
                  !msg.trim() || sending ? "opacity-40" : "active:opacity-80"
                )}
              >
                <Send size={16} color="#ffffff" />
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
