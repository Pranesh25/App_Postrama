import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ShieldAlert } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CommentsSection } from "@/components/feed/CommentsSection";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/Button";
import {
  fetchPostById,
  recordPostView,
} from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { PrivateCommunityError } from "@/lib/data/types";

/**
 * Phase 1 + 2 — 1-to-1 refactor of twttr-clone-central/src/pages/Post.tsx.
 * Preserves:
 * - Community visibility check via canReadCommunityContent()
 * - Title-only preview on PrivateCommunityError (never renders private body)
 * - PostCard + CommentsSection (ported from PostDetailDialog.tsx)
 * - Real AuthProvider user session + Guest sign-up CTA linking to /auth
 */
export default function PostDetailScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { user: authUser } = useAuth();
  const currentUserId = authUser?.id ?? "";

  const {
    data: postResult,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["post", postId, currentUserId],
    queryFn: async () => {
      if (!postId) throw new Error("Post ID is required");
      return fetchPostById(postId, currentUserId || null);
    },
    enabled: Boolean(postId),
  });

  const post = postResult?.data ?? null;

  useEffect(() => {
    if (post?.id && currentUserId) {
      recordPostView(post.id, currentUserId);
    }
  }, [post?.id, currentUserId]);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && post) {
      const heading = post.title?.trim() || post.content?.slice(0, 60)?.trim() || "Post";
      document.title = `${heading} | Postrama`;
    }
  }, [post]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background dark:bg-background-dark">
        <ActivityIndicator size="large" color="#fa8231" />
      </SafeAreaView>
    );
  }

  if (error || !post) {
    const isPrivate = error instanceof PrivateCommunityError;
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
        <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
          <Pressable
            onPress={handleBack}
            className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          >
            <ArrowLeft size={20} color="#fa8231" />
          </Pressable>
          <Text className="text-lg font-semibold text-foreground dark:text-foreground-dark">
            Post
          </Text>
        </View>

        <View className="flex-1 items-center justify-center gap-3 px-8">
          <ShieldAlert size={40} color={isPrivate ? "#c8a34b" : "#94a3b8"} />
          <Text className="text-center text-xl font-bold text-foreground dark:text-foreground-dark">
            {isPrivate ? "Private community discussion" : "Post unavailable"}
          </Text>
          {isPrivate ? (
            <View className="mt-1 rounded-xl border border-featured-border bg-featured-bg px-4 py-3">
              <Text className="text-center text-xs uppercase tracking-wider text-featured-gold">
                Title-only preview
              </Text>
              <Text className="mt-1 text-center text-sm font-medium text-featured-fg">
                {error.preview.title}
              </Text>
            </View>
          ) : null}
          <Text className="text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            {isPrivate
              ? "Join this community to read its discussions."
              : "This post may be private, deleted, or temporarily unavailable."}
          </Text>
          <Button onPress={handleBack} className="mt-2">
            <ArrowLeft size={16} color="#ffffff" />
            <Text className="text-sm font-semibold text-white">Back</Text>
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={handleBack}
            className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          >
            <ArrowLeft size={20} color="#fa8231" />
          </Pressable>
          <Text className="text-lg font-semibold text-foreground dark:text-foreground-dark">
            Post
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          keyboardShouldPersistTaps="handled"
        >
          <PostCard
            post={post}
            currentUserId={currentUserId}
            onDeleted={handleBack}
            onCommentPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
            onAuthorPress={(username) =>
              router.push({
                pathname: "/profile/[username]",
                params: { username },
              })
            }
            onTagOrMentionPress={(label) => {
              if (label.startsWith("#")) {
                router.push({
                  pathname: "/hashtag/[tag]",
                  params: { tag: label.slice(1) },
                });
              } else if (label.startsWith("@")) {
                router.push({
                  pathname: "/profile/[username]",
                  params: { username: label.slice(1) },
                });
              }
            }}
          />

          <CommentsSection postId={post.id} currentUserId={currentUserId} />

          {/* CTA for unauthenticated users (mirrors Post.tsx lines 124-136) */}
          {!currentUserId && (
            <View className="border-t border-border dark:border-border-dark bg-secondary/40 dark:bg-secondary-dark px-6 py-6 items-center gap-3">
              <Text className="text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                Join Postrama to like, comment, and share posts!
              </Text>
              <Button
                onPress={() =>
                  router.push({
                    pathname: "/auth",
                    params: { next: `/post/${post.id}` },
                  })
                }
                className="w-full max-w-xs"
              >
                Sign up for free
              </Button>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
