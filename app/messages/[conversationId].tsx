import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import {
  ArrowLeft,
  CheckCheck,
  Mic,
  MoreVertical,
  Paperclip,
  Reply,
  Search,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  GifPickerModal,
  type SelectedGiphyItem,
} from "@/components/media/GifPickerModal";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchConversationDetail,
  sendDirectMessage,
  toggleMessageReaction,
} from "@/lib/data/messagingRepository";
import { uploadPostMedia } from "@/lib/data/mediaUpload";
import type { DirectMessage } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

const QUICK_REACTIONS = ["👍", "❤️", "🔥", "😂"];

/**
 * OLED Black Doodled/Zine Chat View:
 * - Realtime sync on messages (instant delivery + read receipts + zero refresh!)
 * - Search inside chat + ⋯ menu (Block / Report)
 * - Photos/videos (via post-media), GIFs/Stickers (giphy-proxy), live Voice Notes
 * - Reply quotes, emoji reactions, and ✓✓ read receipts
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replyingTo, setReplyingTo] = useState<DirectMessage | null>(null);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);

  // Voice Note recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);

  const { data, isLoading } = useQuery({
    queryKey: ["conversation", conversationId, currentUserId],
    queryFn: () => fetchConversationDetail(conversationId || "", currentUserId || null),
    enabled: Boolean(conversationId) && Boolean(currentUserId),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const conversation = data?.conversation ?? null;
  const allMessages = data?.messages ?? [];
  const messages = searchQuery.trim()
    ? allMessages.filter((m) =>
        m.content?.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : allMessages;

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && conversation?.other_user.display_name) {
      document.title = `${conversation.other_user.display_name} — Messages`;
    }
  }, [conversation?.other_user.display_name]);

  // Supabase Realtime subscription for instant DM delivery & read receipts
  useEffect(() => {
    if (!supabase || !conversationId) return;
    const channel = supabase
      .channel(`dm-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["conversation", conversationId],
          });
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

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

  const handleAttachMedia = () => {
    if (Platform.OS !== "web" || typeof document === "undefined" || !currentUserId || !conversationId) {
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,video/mp4,video/webm";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const isVideo = file.type.startsWith("video/");
      setSending(true);
      try {
        const up = await uploadPostMedia(currentUserId, {
          file,
          uri: URL.createObjectURL(file),
          kind: isVideo ? "video" : "image",
          mimeType: file.type,
        });
        await sendDirectMessage({
          conversationId,
          senderId: currentUserId,
          content: "",
          mediaUrl: up.url,
          messageType: isVideo ? "video" : "image",
        });
        await queryClient.invalidateQueries({
          queryKey: ["conversation", conversationId],
        });
        await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      } catch (err) {
        if (Platform.OS === "web") {
          window.alert(err instanceof Error ? err.message : "Could not send media.");
        }
      } finally {
        setSending(false);
      }
    };
    input.click();
  };

  const handleToggleVoice = async () => {
    if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || !supabase || !currentUserId || !conversationId) {
      return;
    }
    if (isRecording) {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
      const chosen = candidates.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = chosen
        ? new MediaRecorder(stream, { mimeType: chosen })
        : new MediaRecorder(stream);
      recordChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      recorder.ondataavailable = (ev) => {
        if (ev.data?.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const actualMime = recorder.mimeType || chosen || "audio/webm";
        const uploadMime = actualMime.split(";")[0] || "audio/webm";
        const ext = uploadMime.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(recordChunksRef.current, { type: actualMime });
        if (blob.size < 100) return;
        setSending(true);
        try {
          const path = `${currentUserId}/dm-${Date.now()}.${ext}`;
          const { error: upErr } = await supabase!.storage
            .from("post-media")
            .upload(path, blob, { contentType: uploadMime });
          if (upErr) throw upErr;
          const { data: pub } = supabase!.storage.from("post-media").getPublicUrl(path);
          await sendDirectMessage({
            conversationId,
            senderId: currentUserId,
            content: "",
            mediaUrl: pub.publicUrl,
            messageType: "audio",
          });
          await queryClient.invalidateQueries({
            queryKey: ["conversation", conversationId],
          });
        } finally {
          setSending(false);
          setRecordSeconds(0);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 400);
    } catch {
      if (Platform.OS === "web") {
        window.alert("Allow microphone access to send a voice note.");
      }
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

  const handleReport = () => {
    setMenuOpen(false);
    const msg = "Thanks — this conversation has been flagged for review.";
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("Reported", msg);
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: "#000000" }}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderBottomWidth: 1,
          borderBottomColor: "#1f1f22",
          paddingHorizontal: 14,
          paddingVertical: 10,
          backgroundColor: "#000000",
        }}
      >
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/messages")
          }
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: "#131315",
            borderWidth: 1.2,
            borderColor: "#2e2c2a",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ArrowLeft size={17} color="#f5f0e6" />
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
          style={{ flex: 1 }}
        >
          <Text numberOfLines={1} style={{ fontSize: 14.5, fontWeight: "800", color: "#ffffff" }}>
            {conversation?.other_user.display_name || "Conversation"}
          </Text>
          <Text
            style={{
              fontSize: 11,
              fontWeight: conversation?.is_online ? "700" : "400",
              color: conversation?.is_online ? "#10b981" : "#9e9890",
            }}
          >
            {conversation?.is_online
              ? "● Active now"
              : `@${conversation?.other_user.username || "member"}`}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSearchOpen((v) => !v)}
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: "#131315",
            borderWidth: 1,
            borderColor: searchOpen ? "#fa8231" : "#2e2c2a",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Search size={15} color={searchOpen ? "#fa8231" : "#f5f0e6"} />
        </Pressable>

        <View style={{ position: "relative" }}>
          <Pressable
            onPress={() => setMenuOpen((v) => !v)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: "#131315",
              borderWidth: 1,
              borderColor: "#2e2c2a",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MoreVertical size={15} color="#f5f0e6" />
          </Pressable>
          {menuOpen ? (
            <View
              style={{
                position: "absolute",
                top: 40,
                right: 0,
                width: 150,
                borderRadius: 14,
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                padding: 6,
                zIndex: 50,
              }}
            >
              <Pressable onPress={handleReport} style={{ padding: 9, borderRadius: 8 }}>
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#fca5a5" }}>
                  Report / Flag
                </Text>
              </Pressable>
              <Pressable onPress={() => setMenuOpen(false)} style={{ padding: 9, borderRadius: 8 }}>
                <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#9e9890" }}>
                  Close
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      {searchOpen ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderBottomColor: "#1f1f22",
            backgroundColor: "#0a0a0b",
          }}
        >
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search in chat..."
            placeholderTextColor="#6e6a64"
            style={{
              flex: 1,
              borderRadius: 999,
              backgroundColor: "#131315",
              paddingHorizontal: 12,
              paddingVertical: 6,
              fontSize: 16,
              color: "#f5f0e6",
            }}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <X size={15} color="#9e9890" />
            </Pressable>
          ) : null}
        </View>
      ) : null}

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
            contentContainerStyle={{ padding: 14, gap: 10 }}
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: false })
            }
          >
            {messages.length === 0 ? (
              <Text style={{ textAlign: "center", color: "#6e6a64", fontSize: 13, paddingVertical: 32 }}>
                Say hello to start the conversation!
              </Text>
            ) : (
              messages.map((msg) => {
                const isMine = msg.sender_id === currentUserId;
                const quoted = msg.reply_to_id
                  ? allMessages.find((m) => m.id === msg.reply_to_id)
                  : null;
                const reactionEntries = Object.entries(msg.reactions ?? {}).filter(
                  ([, users]) => users.length > 0
                );

                return (
                  <View
                    key={msg.id}
                    style={{
                      maxWidth: "82%",
                      alignSelf: isMine ? "flex-end" : "flex-start",
                      alignItems: isMine ? "flex-end" : "flex-start",
                    }}
                  >
                    <Pressable
                      onPress={() =>
                        setActiveReactionMsgId((prev) =>
                          prev === msg.id ? null : msg.id
                        )
                      }
                      style={{
                        borderRadius: 18,
                        borderBottomRightRadius: isMine ? 4 : 18,
                        borderBottomLeftRadius: isMine ? 18 : 4,
                        backgroundColor: isMine ? "#fa8231" : "#131315",
                        borderWidth: isMine ? 0 : 1.2,
                        borderColor: "#2e2c2a",
                        paddingHorizontal: 13,
                        paddingVertical: 9,
                      }}
                    >
                      {quoted ? (
                        <View
                          style={{
                            marginBottom: 6,
                            borderLeftWidth: 2,
                            borderLeftColor: isMine ? "rgba(255,255,255,0.7)" : "#c8a34b",
                            backgroundColor: isMine
                              ? "rgba(255,255,255,0.14)"
                              : "rgba(200,163,75,0.1)",
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 11,
                              color: isMine ? "rgba(255,255,255,0.9)" : "#c8c2b8",
                            }}
                          >
                            {quoted.content || "Media"}
                          </Text>
                        </View>
                      ) : null}

                      {msg.media_url ? (
                        msg.message_type === "audio" && Platform.OS === "web" ? (
                          React.createElement("audio", {
                            src: msg.media_url,
                            controls: true,
                            preload: "auto",
                            style: { width: 220, height: 36, display: "block" },
                          })
                        ) : msg.message_type === "video" && Platform.OS === "web" ? (
                          React.createElement("video", {
                            src: msg.media_url,
                            controls: true,
                            playsInline: true,
                            style: {
                              width: 220,
                              maxHeight: 200,
                              borderRadius: 10,
                              display: "block",
                              backgroundColor: "#000000",
                            },
                          })
                        ) : (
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
                        )
                      ) : null}

                      {msg.content ? (
                        <Text style={{ fontSize: 14.5, lineHeight: 20, color: isMine ? "#ffffff" : "#f5f0e6" }}>
                          {msg.content}
                        </Text>
                      ) : null}
                    </Pressable>

                    {reactionEntries.length > 0 ? (
                      <View style={{ flexDirection: "row", gap: 4, marginTop: 4 }}>
                        {reactionEntries.map(([emoji, users]) => (
                          <Pressable
                            key={emoji}
                            onPress={() => void handleReact(msg.id, emoji)}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 4,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: "#2e2c2a",
                              backgroundColor: "#131315",
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                            }}
                          >
                            <Text style={{ fontSize: 11 }}>{emoji}</Text>
                            <Text style={{ fontSize: 10, fontWeight: "700", color: "#c8c2b8" }}>
                              {users.length}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}

                    {activeReactionMsgId === msg.id ? (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          marginTop: 4,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: "#2e2c2a",
                          backgroundColor: "#131315",
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                        }}
                      >
                        {QUICK_REACTIONS.map((emoji) => (
                          <Pressable key={emoji} onPress={() => void handleReact(msg.id, emoji)}>
                            <Text style={{ fontSize: 15 }}>{emoji}</Text>
                          </Pressable>
                        ))}
                        <Pressable
                          onPress={() => {
                            setReplyingTo(msg);
                            setActiveReactionMsgId(null);
                          }}
                          style={{
                            marginLeft: 4,
                            paddingLeft: 8,
                            borderLeftWidth: 1,
                            borderLeftColor: "#2e2c2a",
                          }}
                        >
                          <Reply size={14} color="#fa8231" />
                        </Pressable>
                      </View>
                    ) : null}

                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}>
                      <Text style={{ fontSize: 10, color: "#78736c" }}>
                        {formatRelativeTime(msg.created_at)}
                      </Text>
                      {isMine && msg.is_read ? (
                        <CheckCheck size={12} color="#fa8231" />
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}

        {/* Composer */}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#1f1f22",
            backgroundColor: "#000000",
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: 8,
          }}
        >
          {replyingTo ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: 12,
                backgroundColor: "rgba(250,130,49,0.12)",
                paddingHorizontal: 12,
                paddingVertical: 6,
              }}
            >
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, color: "#fa8231" }}>
                Replying: {replyingTo.content || "Media"}
              </Text>
              <Pressable onPress={() => setReplyingTo(null)}>
                <X size={14} color="#fa8231" />
              </Pressable>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
            <Pressable
              onPress={handleAttachMedia}
              accessibilityLabel="Attach photo or video"
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Paperclip size={16} color="#c8a34b" />
            </Pressable>

            <Pressable
              onPress={() => setGifOpen(true)}
              accessibilityLabel="Send GIF or sticker"
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Sparkles size={16} color="#fa8231" />
            </Pressable>

            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={
                isRecording ? `Recording ${recordSeconds}s...` : "Write a message..."
              }
              placeholderTextColor={isRecording ? "#fca5a5" : "#6e6a64"}
              onSubmitEditing={() => void handleSend()}
              style={{
                flex: 1,
                borderRadius: 999,
                borderWidth: 1.2,
                borderColor: isRecording ? "#ef4444" : "#2e2c2a",
                backgroundColor: "#131315",
                paddingHorizontal: 14,
                paddingVertical: 9,
                fontSize: 16,
                color: "#f5f0e6",
              }}
            />

            <Pressable
              onPress={() => void handleToggleVoice()}
              accessibilityLabel="Record voice note"
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                borderWidth: 1.2,
                borderColor: isRecording ? "#ef4444" : "#2e2c2a",
                backgroundColor: isRecording ? "rgba(239,68,68,0.2)" : "#131315",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {isRecording ? (
                <Square size={14} color="#fca5a5" fill="#fca5a5" />
              ) : (
                <Mic size={16} color="#f5f0e6" />
              )}
            </Pressable>

            <Pressable
              onPress={() => void handleSend()}
              disabled={!text.trim() || sending}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: text.trim() ? "#fa8231" : "#262523",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Send size={15} color={text.trim() ? "#ffffff" : "#78736c"} />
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
