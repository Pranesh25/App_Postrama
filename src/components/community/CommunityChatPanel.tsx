import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, Trash2 } from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

interface ChatRow {
  id: string;
  community_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author_name: string;
  author_username: string;
  author_avatar: string | null;
}

interface CommunityChatPanelProps {
  communityId: string;
  currentUserId: string | null;
  canPost: boolean;
  isOwner: boolean;
  onJoinPrompt: () => void;
}

export function CommunityChatPanel({
  communityId,
  currentUserId,
  canPost,
  isOwner,
  onJoinPrompt,
}: CommunityChatPanelProps) {
  const queryClient = useQueryClient();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["community-chat", communityId],
    queryFn: async (): Promise<ChatRow[]> => {
      if (!supabase || !communityId) return [];
      const { data, error } = await (supabase as any)
        .from("community_chat_messages")
        .select("id, community_id, user_id, content, created_at")
        .eq("community_id", communityId)
        .order("created_at", { ascending: true })
        .limit(80);
      if (error || !data || data.length === 0) return [];

      const userIds = Array.from(new Set((data as any[]).map((r) => r.user_id).filter(Boolean)));
      const profMap = new Map<string, { display_name: string; username: string; avatar_url: string | null }>();
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from("public_profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", userIds);
        (profs ?? []).forEach((p) => {
          if (p.id) {
            profMap.set(p.id, {
              display_name: p.display_name ?? p.username ?? "Member",
              username: p.username ?? "member",
              avatar_url: p.avatar_url ?? null,
            });
          }
        });
      }

      return (data as any[]).map((r) => {
        const prof = profMap.get(r.user_id);
        return {
          id: r.id,
          community_id: r.community_id,
          user_id: r.user_id,
          content: r.content,
          created_at: r.created_at,
          author_name: prof?.display_name ?? "Member",
          author_username: prof?.username ?? "member",
          author_avatar: prof?.avatar_url ?? null,
        };
      });
    },
    enabled: Boolean(communityId),
  });

  useEffect(() => {
    if (!supabase || !communityId) return;
    const channel = supabase
      .channel(`comm-chat-${communityId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "community_chat_messages",
          filter: `community_id=eq.${communityId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["community-chat", communityId] });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [communityId, queryClient]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || !currentUserId || !canPost || sending || !supabase) return;
    setSending(true);
    try {
      const { error } = await (supabase as any).from("community_chat_messages").insert({
        community_id: communityId,
        user_id: currentUserId,
        content: trimmed,
      });
      if (error) throw error;
      setText("");
      await queryClient.invalidateQueries({ queryKey: ["community-chat", communityId] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not send message.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Send failed", msg);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    const ok =
      Platform.OS === "web"
        ? window.confirm("Delete this chat message?")
        : true;
    if (!ok) return;
    await (supabase as any).from("community_chat_messages").delete().eq("id", id);
    await queryClient.invalidateQueries({ queryKey: ["community-chat", communityId] });
  };

  return (
    <View style={{ flex: 1, minHeight: 360 }}>
      {isLoading ? (
        <View style={{ padding: 36, alignItems: "center" }}>
          <ActivityIndicator color="#fa8231" />
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={{ maxHeight: 420 }}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {messages.length === 0 ? (
            <Text style={{ textAlign: "center", color: "#9e9890", fontSize: 13, paddingVertical: 28 }}>
              No chat messages yet. Say hi to the community!
            </Text>
          ) : (
            messages.map((m) => {
              const isMine = m.user_id === currentUserId;
              const canDelete = isMine || isOwner;
              return (
                <View
                  key={m.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: 10,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: isMine ? "#fa8231" : "#2e2c2a",
                    backgroundColor: isMine ? "rgba(250,130,49,0.1)" : "#131315",
                  }}
                >
                  <Avatar size="xs" src={m.author_avatar} fallback={m.author_name} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                        {m.author_name}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#9e9890" }}>
                        @{m.author_username} · {formatRelativeTime(m.created_at)}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 13.5, color: "#e8dec8", lineHeight: 19 }}>
                      {m.content}
                    </Text>
                  </View>
                  {canDelete ? (
                    <Pressable onPress={() => void handleDelete(m.id)} style={{ padding: 4 }}>
                      <Trash2 size={13} color="#fca5a5" />
                    </Pressable>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          padding: 12,
          borderTopWidth: 1,
          borderTopColor: "#22201e",
        }}
      >
        {canPost ? (
          <>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Message the community..."
              placeholderTextColor="#78736c"
              onSubmitEditing={() => void handleSend()}
              style={{
                flex: 1,
                minWidth: 0,
                borderRadius: 999,
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                paddingHorizontal: 14,
                paddingVertical: 9,
                color: "#f5f0e6",
                fontSize: 14,
              }}
            />
            <Pressable
              onPress={() => void handleSend()}
              disabled={!text.trim() || sending}
              style={{
                width: 38,
                height: 38,
                flexShrink: 0,
                borderRadius: 12,
                backgroundColor: text.trim() ? "#fa8231" : "#262523",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Send size={15} color={text.trim() ? "#111111" : "#78736c"} />
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={onJoinPrompt}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: 12,
              backgroundColor: "#fa8231",
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#111111" }}>
              Join community to chat
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
