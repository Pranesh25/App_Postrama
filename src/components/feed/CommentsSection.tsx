import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Reply, Send, Trash2, X } from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { RichText } from "@/components/shared/RichText";
import {
  createComment,
  deleteComment,
  fetchComments,
} from "@/lib/data/postRepository";
import type { CommentItem } from "@/lib/data/types";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

interface CommentsSectionProps {
  postId: string;
  currentUserId: string;
}

/**
 * Ported 1-to-1 from the threaded comment logic in
 * twttr-clone-central/src/components/feed/PostDetailDialog.tsx.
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
      Alert.alert(
        "Failed to comment",
        err instanceof Error ? err.message : "Try again"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (commentId: string) => {
    Alert.alert("Delete comment?", "This removes the comment and its replies.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteComment(commentId, postId);
          await queryClient.invalidateQueries({
            queryKey: ["post-comments", postId],
          });
          await queryClient.invalidateQueries({ queryKey: ["post", postId] });
        },
      },
    ]);
  };

  const renderComment = (item: CommentItem, isReply = false) => {
    const replies = repliesMap.get(item.id) ?? [];
    const isExpanded = expandedReplies.has(item.id);
    const isAuthor = item.user_id === currentUserId;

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
              </Text>
            </View>

            <View className="mt-1">
              <RichText text={item.content} className="text-sm leading-5" />
            </View>

            <View className="mt-2 flex-row items-center gap-4">
              {!isReply && (
                <Pressable
                  onPress={() =>
                    setReplyingTo({
                      id: item.id,
                      username: item.public_profiles?.username || "member",
                    })
                  }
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

              {isAuthor && (
                <Pressable
                  onPress={() => handleDelete(item.id)}
                  className="ml-auto flex-row items-center gap-1 active:opacity-70"
                >
                  <Trash2 size={13} color="#ef4444" />
                </Pressable>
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

        <View className="flex-row items-end gap-2">
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder={
              replyingTo
                ? `Reply to @${replyingTo.username}...`
                : "Write a comment..."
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
