import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  Check,
  Edit3,
  Heart,
  Reply,
  Send,
  Trash2,
  X,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { sbGetProfilesByIds } from "@/lib/data/supabaseAdapter";
import { triggerHaptic } from "@/lib/utils/haptics";

interface MediaCommentRow {
  id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  edited_at: string | null;
  username: string;
  display_name: string;
  avatar_url: string | null;
  like_count: number;
  liked_by_me: boolean;
}

interface MediaCommentsSheetProps {
  visible: boolean;
  onClose: () => void;
  postId: string | null;
  currentUserId: string | null;
  isAuthenticated: boolean;
  onCountChanged?: () => void;
}

export function MediaCommentsSheet({
  visible,
  onClose,
  postId,
  currentUserId,
  isAuthenticated,
  onCountChanged,
}: MediaCommentsSheetProps) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; username: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ["media-comments", postId, currentUserId],
    queryFn: async (): Promise<MediaCommentRow[]> => {
      if (!supabase || !postId) return [];
      const { data, error } = await supabase
        .from("comments")
        .select("id, user_id, parent_id, content, created_at, edited_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: true })
        .limit(150);
      if (error || !data) return [];

      const commentIds = data.map((c) => c.id);
      const userIds = Array.from(new Set(data.map((c) => c.user_id)));
      const [profs, likesRes] = await Promise.all([
        sbGetProfilesByIds(userIds),
        commentIds.length > 0
          ? (supabase as any)
              .from("comment_likes")
              .select("comment_id, user_id")
              .in("comment_id", commentIds)
          : Promise.resolve({ data: [] }),
      ]);

      const likeCountMap: Record<string, number> = {};
      const likedByMeMap: Record<string, boolean> = {};
      for (const l of (likesRes?.data ?? []) as Array<{
        comment_id: string;
        user_id: string;
      }>) {
        likeCountMap[l.comment_id] = (likeCountMap[l.comment_id] ?? 0) + 1;
        if (currentUserId && l.user_id === currentUserId) {
          likedByMeMap[l.comment_id] = true;
        }
      }

      return data.map((c) => ({
        id: c.id,
        user_id: c.user_id,
        parent_id: c.parent_id ?? null,
        content: c.content,
        created_at: c.created_at,
        edited_at: c.edited_at ?? null,
        username: profs[c.user_id]?.username ?? "member",
        display_name: profs[c.user_id]?.display_name ?? "Member",
        avatar_url: profs[c.user_id]?.avatar_url ?? null,
        like_count: likeCountMap[c.id] ?? 0,
        liked_by_me: Boolean(likedByMeMap[c.id]),
      }));
    },
    enabled: Boolean(visible && postId),
  });

  const { roots, repliesByParent } = useMemo(() => {
    const map: Record<string, MediaCommentRow[]> = {};
    const top: MediaCommentRow[] = [];
    for (const c of comments) {
      if (c.parent_id) {
        map[c.parent_id] = map[c.parent_id] ?? [];
        map[c.parent_id].push(c);
      } else {
        top.push(c);
      }
    }
    return { roots: top, repliesByParent: map };
  }, [comments]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["media-comments", postId] });
    await queryClient.invalidateQueries({ queryKey: ["video-reels-posts"] });
    onCountChanged?.();
  };

  const requireAuth = () => {
    if (!isAuthenticated || !currentUserId) {
      onClose();
      router.push("/auth");
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || !postId || !supabase || busy) return;
    if (!requireAuth()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("comments").insert({
        post_id: postId,
        user_id: currentUserId!,
        parent_id: replyTo?.id ?? null,
        content: trimmed,
      });
      if (!error) {
        setText("");
        setReplyTo(null);
        triggerHaptic("success");
        await invalidate();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLike = async (c: MediaCommentRow) => {
    if (!supabase || !requireAuth()) return;
    triggerHaptic("light");
    const nextLiked = !c.liked_by_me;
    queryClient.setQueryData<MediaCommentRow[]>(
      ["media-comments", postId, currentUserId],
      (old) =>
        Array.isArray(old)
          ? old.map((row) =>
              row.id === c.id
                ? {
                    ...row,
                    liked_by_me: nextLiked,
                    like_count: Math.max(0, row.like_count + (nextLiked ? 1 : -1)),
                  }
                : row
            )
          : old
    );
    try {
      if (nextLiked) {
        await (supabase as any).from("comment_likes").insert({
          comment_id: c.id,
          user_id: currentUserId,
        });
      } else {
        await (supabase as any)
          .from("comment_likes")
          .delete()
          .eq("comment_id", c.id)
          .eq("user_id", currentUserId);
      }
    } catch {
      await invalidate();
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const trimmed = editText.trim();
    if (!trimmed || !supabase) return;
    await supabase
      .from("comments")
      .update({ content: trimmed, edited_at: new Date().toISOString() })
      .eq("id", commentId)
      .eq("user_id", currentUserId!);
    setEditingId(null);
    setEditText("");
    await invalidate();
  };

  const handleDelete = async (commentId: string) => {
    if (!supabase || !currentUserId) return;
    triggerHaptic("light");
    await supabase
      .from("comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", currentUserId);
    await invalidate();
  };

  const renderComment = (c: MediaCommentRow, isReply: boolean) => {
    const isMine = Boolean(currentUserId && c.user_id === currentUserId);
    const isEditing = editingId === c.id;
    return (
      <View
        key={c.id}
        style={{
          flexDirection: "row",
          gap: 10,
          marginLeft: isReply ? 34 : 0,
          alignItems: "flex-start",
        }}
      >
        <Avatar sizePx={isReply ? 26 : 32} src={c.avatar_url} fallback={c.display_name} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "800", color: "#fa8231" }}>
              @{c.username}
            </Text>
            {c.edited_at ? (
              <Text style={{ fontSize: 10, color: "#6e6a64" }}>edited</Text>
            ) : null}
          </View>

          {isEditing ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <TextInput
                value={editText}
                onChangeText={setEditText}
                autoFocus
                style={{
                  flex: 1,
                  borderRadius: 10,
                  backgroundColor: "#09090b",
                  borderWidth: 1,
                  borderColor: "#fa8231",
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  fontSize: 15,
                  color: "#f5f0e6",
                }}
              />
              <Pressable onPress={() => void handleSaveEdit(c.id)} hitSlop={6}>
                <Check size={16} color="#4ade80" />
              </Pressable>
              <Pressable
                onPress={() => {
                  setEditingId(null);
                  setEditText("");
                }}
                hitSlop={6}
              >
                <X size={16} color="#9e9890" />
              </Pressable>
            </View>
          ) : (
            <Text style={{ fontSize: 13.5, color: "#f5f0e6", lineHeight: 19 }}>
              {c.content}
            </Text>
          )}

          {/* Action Row: Like · Reply · Edit · Delete */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 2 }}>
            <Pressable
              onPress={() => void handleToggleLike(c)}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Heart
                size={13}
                color={c.liked_by_me ? "#ef4444" : "#9e9890"}
                fill={c.liked_by_me ? "#ef4444" : "none"}
              />
              <Text style={{ fontSize: 11, fontWeight: "700", color: c.liked_by_me ? "#ef4444" : "#9e9890" }}>
                {c.like_count > 0 ? c.like_count : "Like"}
              </Text>
            </Pressable>

            {!isReply ? (
              <Pressable
                onPress={() => setReplyTo({ id: c.id, username: c.username })}
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                <Reply size={13} color="#9e9890" />
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#9e9890" }}>
                  Reply
                </Text>
              </Pressable>
            ) : null}

            {isMine && !isEditing ? (
              <>
                <Pressable
                  onPress={() => {
                    setEditingId(c.id);
                    setEditText(c.content);
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
                >
                  <Edit3 size={12} color="#9e9890" />
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#9e9890" }}>
                    Edit
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleDelete(c.id)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
                >
                  <Trash2 size={12} color="#fca5a5" />
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#fca5a5" }}>
                    Delete
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(0,0,0,0.68)",
        }}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            maxHeight: "76%",
            backgroundColor: "#111113",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            borderTopWidth: 1.3,
            borderColor: "#2e2c2a",
            padding: 16,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
              Comments ({comments.length})
            </Text>
            <Pressable onPress={onClose}>
              <X size={20} color="#9e9890" />
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 14 }}>
            {isLoading ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 24 }} />
            ) : roots.length === 0 ? (
              <Text style={{ fontSize: 13, color: "#9e9890", paddingVertical: 24, textAlign: "center" }}>
                No comments yet — start the conversation!
              </Text>
            ) : (
              roots.map((root) => (
                <View key={root.id} style={{ gap: 10 }}>
                  {renderComment(root, false)}
                  {(repliesByParent[root.id] ?? []).map((reply) =>
                    renderComment(reply, true)
                  )}
                </View>
              ))
            )}
          </ScrollView>

          {replyTo ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "#1b1917",
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text style={{ fontSize: 11.5, color: "#fa8231", fontWeight: "700" }}>
                Replying to @{replyTo.username}
              </Text>
              <Pressable onPress={() => setReplyTo(null)}>
                <X size={14} color="#9e9890" />
              </Pressable>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={replyTo ? `Reply to @${replyTo.username}...` : "Add a comment..."}
              placeholderTextColor="#6e6a64"
              onSubmitEditing={() => void handleSubmit()}
              style={{
                flex: 1,
                borderRadius: 999,
                backgroundColor: "#09090b",
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                paddingHorizontal: 14,
                paddingVertical: 9,
                fontSize: 16,
                color: "#f5f0e6",
              }}
            />
            <Pressable
              disabled={!text.trim() || busy}
              onPress={() => void handleSubmit()}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: text.trim() ? "#fa8231" : "#242321",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Send size={16} color={text.trim() ? "#000000" : "#78736c"} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
