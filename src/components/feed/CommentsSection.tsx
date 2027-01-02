import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  Pencil,
  Reply,
  Send,
  Trash2,
  X,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { RichText } from "@/components/shared/RichText";
import { supabase } from "@/integrations/supabase/client";
import {
  createComment,
  deleteComment,
  fetchComments,
  updateComment,
} from "@/lib/data/postRepository";
import type { CommentItem } from "@/lib/data/types";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

interface CommentsSectionProps {
  postId: string;
  currentUserId: string;
}

type MentionCandidate = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

/**
 * Threaded comments with:
 * - Reply threads + counts
 * - Edit comment inline + "(edited)" hint
 * - Delete comment working on both web (window.confirm) and mobile (Alert.alert)
 * - Live @mention autocomplete
 */
export function CommentsSection({ postId, currentUserId }: CommentsSectionProps) {
  const queryClient = useQueryClient();
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{
    id: string;
    username: string;
  } | null>(null);
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(
    () => new Set()
  );

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Purple comment likes backed by public.comment_likes
  const [likeOverrides, setLikeOverrides] = useState<
    Record<string, { liked: boolean; count: number }>
  >({});

  const { data: commentLikesMap = {} } = useQuery({
    queryKey: ["comment-likes-map", postId, currentUserId],
    queryFn: async (): Promise<Record<string, { liked: boolean; count: number }>> => {
      if (!supabase) return {};
      const { data: postComments } = await supabase
        .from("comments")
        .select("id")
        .eq("post_id", postId);
      const ids = (postComments ?? []).map((c) => c.id);
      if (ids.length === 0) return {};

      const { data } = await (supabase as any)
        .from("comment_likes")
        .select("comment_id, user_id")
        .in("comment_id", ids);

      const map: Record<string, { liked: boolean; count: number }> = {};
      for (const row of (data ?? []) as Array<{ comment_id: string; user_id: string }>) {
        const entry = map[row.comment_id] ?? { liked: false, count: 0 };
        entry.count += 1;
        if (currentUserId && row.user_id === currentUserId) {
          entry.liked = true;
        }
        map[row.comment_id] = entry;
      }
      return map;
    },
    enabled: Boolean(postId),
  });

  const getCommentLike = (commentId: string) =>
    likeOverrides[commentId] ?? commentLikesMap[commentId] ?? { liked: false, count: 0 };

  const handleToggleCommentLike = async (commentId: string) => {
    if (!supabase || !currentUserId) return;
    const prev = getCommentLike(commentId);
    const next = {
      liked: !prev.liked,
      count: Math.max(0, prev.count + (prev.liked ? -1 : 1)),
    };
    setLikeOverrides((m) => ({ ...m, [commentId]: next }));
    try {
      if (next.liked) {
        await (supabase as any)
          .from("comment_likes")
          .insert({ comment_id: commentId, user_id: currentUserId });
      } else {
        await (supabase as any)
          .from("comment_likes")
          .delete()
          .eq("comment_id", commentId)
          .eq("user_id", currentUserId);
      }
    } catch {
      setLikeOverrides((m) => ({ ...m, [commentId]: prev }));
    }
  };

  // Live @mention query derived from trailing "@token"
  const mentionQuery = useMemo(() => {
    const m = comment.match(/(?:^|\s)@([a-zA-Z0-9_]{1,24})$/);
    return m ? m[1] : null;
  }, [comment]);

  const { data: mentionUsers = [] } = useQuery({
    queryKey: ["mention-search", mentionQuery],
    queryFn: async (): Promise<MentionCandidate[]> => {
      if (!supabase || !mentionQuery) return [];
      const { data } = await supabase
        .from("public_profiles")
        .select("id, username, display_name, avatar_url")
        .ilike("username", `${mentionQuery}%`)
        .limit(5);
      return (data ?? []).map((p) => ({
        id: p.id!,
        username: p.username ?? "member",
        display_name: p.display_name ?? p.username ?? "Member",
        avatar_url: p.avatar_url ?? null,
      }));
    },
    enabled: Boolean(mentionQuery),
  });

  const insertMention = (username: string) => {
    setComment((prev) =>
      prev.replace(/(?:^|\s)@([a-zA-Z0-9_]{1,24})$/, (match) =>
        match.startsWith(" ") ? ` @${username} ` : `@${username} `
      )
    );
  };

  const { data: result, isLoading } = useQuery({
    queryKey: ["post-comments", postId],
    queryFn: () => fetchComments(postId),
  });

  const comments = result?.data ?? [];

  const { topLevel, repliesMap } = useMemo(() => {
    const top: CommentItem[] = [];
    const map = new Map<string, CommentItem[]>();
    for (const c of comments) {
      if (!c.parent_id) {
        top.push(c);
      } else {
        const list = map.get(c.parent_id) ?? [];
        list.push(c);
        map.set(c.parent_id, list);
      }
    }
    map.forEach((list) => {
      list.sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    });
    return { topLevel: top, repliesMap: map };
  }, [comments]);

  const toggleReplies = (commentId: string) => {
    setExpandedReplies((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  const handleSubmit = async () => {
    const trimmed = comment.trim();
    if (!trimmed || !currentUserId || submitting) return;
    setSubmitting(true);
    try {
      await createComment({
        postId,
        userId: currentUserId,
        content: trimmed,
        parentId: replyingTo?.id ?? null,
      });
      setComment("");
      if (replyingTo) {
        setExpandedReplies((prev) => new Set(prev).add(replyingTo.id));
      }
      setReplyingTo(null);
      await queryClient.invalidateQueries({ queryKey: ["post-comments", postId] });
      await queryClient.invalidateQueries({ queryKey: ["post", postId] });
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Try again";
      if (Platform.OS === "web") window.alert(`Failed to comment: ${msg}`);
      else Alert.alert("Failed to comment", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const trimmed = editingText.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    try {
      await updateComment(commentId, trimmed);
      setEditingId(null);
      setEditingText("");
      await queryClient.invalidateQueries({ queryKey: ["post-comments", postId] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update comment.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Update failed", msg);
    } finally {
      setSavingEdit(false);
    }
  };

  const executeDelete = async (commentId: string) => {
    try {
      await deleteComment(commentId, postId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["post-comments", postId] }),
        queryClient.invalidateQueries({ queryKey: ["post", postId] }),
        queryClient.invalidateQueries({ queryKey: ["pilot-posts"] }),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not delete comment.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Delete failed", msg);
    }
  };

  const handleDelete = (commentId: string) => {
    if (Platform.OS === "web") {
      if (window.confirm("Delete comment? This removes the comment and its replies.")) {
        void executeDelete(commentId);
      }
      return;
    }
    Alert.alert("Delete comment?", "This removes the comment and its replies.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void executeDelete(commentId);
        },
      },
    ]);
  };

  const renderComment = (item: CommentItem, isReply = false) => {
    const replies = repliesMap.get(item.id) ?? [];
    const isExpanded = expandedReplies.has(item.id);
    const isAuthor = item.user_id === currentUserId;
    const isEditing = editingId === item.id;
    const wasEdited = Boolean(item.edited_at);

    return (
      <View
        key={item.id}
        className={cn(
          isReply
            ? "ml-8 mt-3 border-l-2 border-border dark:border-border-dark pl-3"
            : "border-b border-border dark:border-border-dark px-4 py-3.5"
        )}
      >
        <View className="flex-row items-start gap-2.5">
          <Avatar
            size={isReply ? "xs" : "sm"}
            src={item.public_profiles?.avatar_url}
            fallback={
              item.public_profiles?.display_name ||
              item.public_profiles?.username
            }
          />
          <View className="flex-1">
            <View className="flex-row flex-wrap items-center gap-1.5">
              <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
                {item.public_profiles?.display_name || "Member"}
              </Text>
              <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                @{item.public_profiles?.username || "member"} ·{" "}
                {formatRelativeTime(item.created_at)}
                {wasEdited ? " · edited" : ""}
              </Text>
            </View>

            {isEditing ? (
              <View className="mt-2 gap-2">
                <TextInput
                  value={editingText}
                  onChangeText={setEditingText}
                  multiline
                  autoFocus
                  className="rounded-xl border border-primary/50 bg-secondary/40 dark:bg-secondary-dark px-3 py-2 text-sm text-foreground dark:text-foreground-dark"
                />
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => void handleSaveEdit(item.id)}
                    disabled={savingEdit || !editingText.trim()}
                    className="flex-row items-center gap-1 rounded-lg bg-primary px-3 py-1.5 active:opacity-80"
                  >
                    <Check size={13} color="#000000" />
                    <Text className="text-xs font-bold text-black">
                      {savingEdit ? "Saving..." : "Save"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setEditingId(null);
                      setEditingText("");
                    }}
                    className="rounded-lg border border-border dark:border-border-dark px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                      Cancel
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View className="mt-1">
                <RichText text={item.content} className="text-sm leading-5" />
              </View>
            )}

            <View className="mt-2 flex-row items-center gap-4">
              {(() => {
                const cl = getCommentLike(item.id);
                return (
                  <Pressable
                    onPress={() => void handleToggleCommentLike(item.id)}
                    className="flex-row items-center gap-1 active:opacity-70"
                  >
                    <Heart
                      size={13.5}
                      color={cl.liked ? "#a855f7" : "#64748b"}
                      fill={cl.liked ? "#a855f7" : "none"}
                    />
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: cl.liked ? "#a855f7" : "#9e9890" }}
                    >
                      {cl.count > 0 ? cl.count : "Like"}
                    </Text>
                  </Pressable>
                );
              })()}

              {!isReply && (
                <Pressable
                  onPress={() => {
                    const handle = item.public_profiles?.username || "member";
                    setReplyingTo({ id: item.id, username: handle });
                    setComment((prev) =>
                      prev.trim() ? prev : `@${handle} `
                    );
                  }}
                  className="flex-row items-center gap-1 active:opacity-70"
                >
                  <Reply size={13} color="#64748b" />
                  <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                    Reply
                  </Text>
                </Pressable>
              )}

              {replies.length > 0 && (
                <Pressable
                  onPress={() => toggleReplies(item.id)}
                  className="flex-row items-center gap-1 active:opacity-70"
                >
                  {isExpanded ? (
                    <ChevronUp size={13} color="#fa8231" />
                  ) : (
                    <ChevronDown size={13} color="#fa8231" />
                  )}
                  <Text className="text-xs font-medium text-primary">
                    {replies.length}{" "}
                    {replies.length === 1 ? "reply" : "replies"}
                  </Text>
                </Pressable>
              )}

              {isAuthor && !isEditing && (
                <View className="ml-auto flex-row items-center gap-3">
                  <Pressable
                    onPress={() => {
                      setEditingId(item.id);
                      setEditingText(item.content);
                    }}
                    className="flex-row items-center gap-1 active:opacity-70"
                  >
                    <Pencil size={12.5} color="#9e9890" />
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      Edit
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleDelete(item.id)}
                    className="flex-row items-center gap-1 active:opacity-70"
                  >
                    <Trash2 size={13} color="#ef4444" />
                  </Pressable>
                </View>
              )}
            </View>

            {isExpanded && replies.map((r) => renderComment(r, true))}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View className="pb-6">
      <View className="border-b border-border dark:border-border-dark px-4 py-3">
        <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
          Comments ({comments.length})
        </Text>
      </View>

      {/* Comment Composer */}
      <View className="border-b border-border dark:border-border-dark px-4 py-3">
        {replyingTo && (
          <View className="mb-2 flex-row items-center justify-between rounded-lg bg-primary/10 px-3 py-1.5">
            <Text className="text-xs text-primary font-medium">
              Replying to @{replyingTo.username}
            </Text>
            <Pressable onPress={() => setReplyingTo(null)}>
              <X size={14} color="#fa8231" />
            </Pressable>
          </View>
        )}

        {/* @mention autocomplete dropdown */}
        {mentionQuery && mentionUsers.length > 0 && (
          <View className="mb-2 rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-1.5">
            {mentionUsers.map((u) => (
              <Pressable
                key={u.id}
                onPress={() => insertMention(u.username)}
                className="flex-row items-center gap-2 rounded-lg px-2.5 py-2 active:bg-muted dark:active:bg-muted-dark"
              >
                <Avatar size="xs" src={u.avatar_url} fallback={u.display_name} />
                <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
                  {u.display_name}
                </Text>
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  @{u.username}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <View className="flex-row items-end gap-2">
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder={
              replyingTo
                ? `Reply to @${replyingTo.username}...`
                : "Write a comment... (type @ to mention)"
            }
            placeholderTextColor="#94a3b8"
            multiline
            className="max-h-28 flex-1 rounded-xl border border-border dark:border-border-dark bg-secondary/40 dark:bg-secondary-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
          />
          <Pressable
            onPress={handleSubmit}
            disabled={!comment.trim() || submitting}
            className={cn(
              "h-10 w-10 items-center justify-center rounded-xl bg-primary",
              !comment.trim() || submitting ? "opacity-40" : "active:opacity-80"
            )}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Send size={16} color="#ffffff" />
            )}
          </Pressable>
        </View>
      </View>

      {/* Thread List */}
      {isLoading ? (
        <View className="items-center py-8">
          <ActivityIndicator color="#fa8231" />
        </View>
      ) : topLevel.length === 0 ? (
        <View className="items-center py-10 px-6">
          <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No comments yet. Start the conversation!
          </Text>
        </View>
      ) : (
        topLevel.map((item) => renderComment(item, false))
      )}
    </View>
  );
}
