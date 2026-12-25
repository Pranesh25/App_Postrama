import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Hash } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PostCard } from "@/components/feed/PostCard";
import { fetchPostsByHashtag } from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Phase 3 — 1-to-1 mobile refactor of twttr-clone-central/src/pages/Hashtag.tsx.
 */
export default function HashtagScreen() {
  const { tag } = useLocalSearchParams<{ tag: string }>();
  const normalized = (tag || "").toLowerCase().replace(/^#/, "");
  const { user } = useAuth();
  const currentUserId = user?.id ?? "";

  const { data: result, isLoading } = useQuery({
    queryKey: ["hashtag-posts", normalized, currentUserId],
    queryFn: () => fetchPostsByHashtag(normalized, currentUserId || null),
    enabled: Boolean(normalized),
  });

  const posts = result?.data ?? [];

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Hash size={18} color="#fa8231" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          {normalized}
        </Text>
        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
          · {posts.length} {posts.length === 1 ? "post" : "posts"}
        </Text>
      </View>

      <ScrollView className="flex-1">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : posts.length === 0 ? (
          <View className="items-center px-6 py-16">
            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
              No posts yet for #{normalized}. Be the first!
            </Text>
          </View>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={currentUserId}
              onCardPress={() =>
                router.push({
                  pathname: "/post/[postId]",
                  params: { postId: post.id },
                })
              }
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
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
