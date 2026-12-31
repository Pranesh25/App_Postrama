import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, CheckCheck, Reply, Send, Sparkles, X } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  GifPickerModal,
  type SelectedGiphyItem,
} from "@/components/media/GifPickerModal";
import { Avatar } from "@/components/ui/Avatar";
import {
  fetchConversationDetail,
  sendDirectMessage,
  toggleMessageReaction,
} from "@/lib/data/messagingRepository";
import type { DirectMessage } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

const QUICK_REACTIONS = ["👍", "❤️", "🔥", "😂"];

/**
 * Phase 4 — Core mobile refactor of twttr-clone-central/src/pages/Conversation.tsx.
 * Features: bubbles, read receipts, reply quote banner, emoji reactions, optimistic send.
 */
export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const currentUserId = user?.id ?? "";
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<DirectMessage | null>(null);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(
    null
  );

  const { data, isLoading } = useQuery({
    queryKey: ["conversation", conversationId, currentUserId],
    queryFn: () => fetchConversationDetail(conversationId || "", currentUserId || null),
    enabled: Boolean(conversationId) && Boolean(currentUserId),
  });

  const conversation = data?.conversation ?? null;
  const messages = data?.messages ?? [];

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || !conversationId || !currentUserId || sending) return;
    setSending(true);
    try {
      await sendDirectMessage({
        conversationId,
        senderId: currentUserId,
        content: trimmed,
        replyToId: replyingTo?.id ?? null,
      });
      setText("");
      setReplyingTo(null);
      await queryClient.invalidateQueries({
        queryKey: ["conversation", conversationId],
      });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } finally {
      setSending(false);
    }
  };

  const handleSendGif = async (item: SelectedGiphyItem) => {
    if (!conversationId || !currentUserId || sending) return;
    setSending(true);
    try {
      await sendDirectMessage({
        conversationId,
        senderId: currentUserId,
        content: "",
        mediaUrl: item.url,
        messageType: item.kind === "stickers" ? "sticker" : "gif",
      });
      await queryClient.invalidateQueries({
        queryKey: ["conversation", conversationId],
      });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (!currentUserId) return;
    await toggleMessageReaction(messageId, emoji, currentUserId);
    setActiveReactionMsgId(null);
    await queryClient.invalidateQueries({
      queryKey: ["conversation", conversationId],
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
      {/* Header */}
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(tabs)/messages")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>

        <Avatar
          size="sm"
          src={conversation?.other_user.avatar_url}
          fallback={conversation?.other_user.display_name || "U"}
        />

        <Pressable
          onPress={() => {
            if (conversation?.other_user.username) {
              router.push({
                pathname: "/profile/[username]",
                params: { username: conversation.other_user.username },
              });
            }
          }}
          className="flex-1"
        >
          <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
            {conversation?.other_user.display_name || "Conversation"}
          </Text>
          <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
            {conversation?.is_online
              ? "Active now"
              : `@${conversation?.other_user.username || "member"}`}
          </Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#fa8231" />
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerClassName="p-4 gap-3"
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: false })
            }
          >
            {messages.map((msg) => {
              const isMine = msg.sender_id === currentUserId;
              const quoted = msg.reply_to_id
                ? messages.find((m) => m.id === msg.reply_to_id)
                : null;
              const reactionEntries = Object.entries(msg.reactions ?? {}).filter(
                ([, users]) => users.length > 0
              );

              return (
                <View
                  key={msg.id}
                  className={cn(
                    "max-w-[82%]",
                    isMine ? "self-end items-end" : "self-start items-start"
                  )}
                >
                  <Pressable
                    onLongPress={() =>
                      setActiveReactionMsgId((prev) =>
                        prev === msg.id ? null : msg.id
                      )
                    }
                    onPress={() =>
                      setActiveReactionMsgId((prev) =>
                        prev === msg.id ? null : msg.id
                      )
                    }
                    className={cn(
                      "rounded-2xl px-3.5 py-2.5",
                      isMine
                        ? "bg-primary rounded-br-sm"
                        : "border border-border dark:border-border-dark bg-card dark:bg-card-dark rounded-bl-sm"
                    )}
                  >
                    {quoted ? (
                      <View
                        className={cn(
                          "mb-1.5 rounded-lg border-l-2 px-2 py-1",
                          isMine
                            ? "border-white/70 bg-white/15"
                            : "border-primary bg-primary/10"
                        )}
                      >
                        <Text
                          numberOfLines={1}
                          className={cn(
                            "text-[11px]",
                            isMine
                              ? "text-white/90"
                              : "text-muted-foreground dark:text-muted-foreground-dark"
                          )}
                        >
                          {quoted.content}
                        </Text>
                      </View>
                    ) : null}

                    {msg.media_url ? (
                      <Image
                        source={{ uri: msg.media_url }}
                        style={{
                          width: msg.message_type === "sticker" ? 132 : 210,
                          height: msg.message_type === "sticker" ? 132 : 160,
                          borderRadius: 12,
                          marginBottom: msg.content ? 6 : 0,
                        }}
                        resizeMode={
                          msg.message_type === "sticker" ? "contain" : "cover"
                        }
                      />
                    ) : null}

                    {msg.content ? (
                      <Text
                        className={cn(
                          "text-sm leading-5",
                          isMine
                            ? "text-white"
                            : "text-foreground dark:text-foreground-dark"
                        )}
                      >
                        {msg.content}
                      </Text>
                    ) : null}
                  </Pressable>

                  {/* Reaction chips */}
                  {reactionEntries.length > 0 && (
                    <View className="mt-1 flex-row gap-1">
                      {reactionEntries.map(([emoji, users]) => (
                        <Pressable
                          key={emoji}
                          onPress={() => handleReact(msg.id, emoji)}
                          className="flex-row items-center gap-1 rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark px-2 py-0.5"
                        >
                          <Text className="text-[11px]">{emoji}</Text>
                          <Text className="text-[10px] font-semibold text-muted-foreground dark:text-muted-foreground-dark">
                            {users.length}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}

                  {/* Quick action strip on tap */}
                  {activeReactionMsgId === msg.id && (
                    <View className="mt-1 flex-row items-center gap-1.5 rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark px-2 py-1">
                      {QUICK_REACTIONS.map((emoji) => (
                        <Pressable
                          key={emoji}
                          onPress={() => handleReact(msg.id, emoji)}
                          className="px-1 active:opacity-70"
                        >
                          <Text className="text-sm">{emoji}</Text>
                        </Pressable>
                      ))}
                      <Pressable
                        onPress={() => {
                          setReplyingTo(msg);
                          setActiveReactionMsgId(null);
                        }}
                        className="ml-1 border-l border-border dark:border-border-dark pl-2"
                      >
                        <Reply size={13} color="#fa8231" />
                      </Pressable>
                    </View>
                  )}

                  {/* Timestamp + read receipt */}
                  <View className="mt-1 flex-row items-center gap-1">
                    <Text className="text-[10px] text-muted-foreground dark:text-muted-foreground-dark">
                      {formatRelativeTime(msg.created_at)}
                    </Text>
                    {isMine && msg.is_read ? (
                      <CheckCheck size={12} color="#fa8231" />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* Composer */}
        <View className="border-t border-border dark:border-border-dark px-4 py-2.5 gap-2">
          {replyingTo ? (
            <View className="flex-row items-center justify-between rounded-xl bg-primary/10 px-3 py-1.5">
              <Text numberOfLines={1} className="flex-1 text-xs text-primary">
                Replying: {replyingTo.content}
              </Text>
              <Pressable onPress={() => setReplyingTo(null)}>
                <X size={14} color="#fa8231" />
              </Pressable>
            </View>
          ) : null}

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => setGifOpen(true)}
              accessibilityLabel="Send GIF or sticker"
              className="h-10 w-10 items-center justify-center rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark active:opacity-75"
            >
              <Sparkles size={18} color="#fa8231" />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Write a message..."
              placeholderTextColor="#94a3b8"
              onSubmitEditing={handleSend}
              className="flex-1 rounded-full border border-border dark:border-border-dark bg-secondary/50 dark:bg-secondary-dark px-4 py-2.5 text-sm text-foreground dark:text-foreground-dark"
            />
            <Pressable
              onPress={handleSend}
              disabled={!text.trim() || sending}
              className={cn(
                "h-10 w-10 items-center justify-center rounded-full bg-primary",
                !text.trim() || sending ? "opacity-40" : "active:opacity-80"
              )}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Send size={16} color="#ffffff" />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <GifPickerModal
        visible={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(item) => void handleSendGif(item)}
      />
    </SafeAreaView>
  );
}
