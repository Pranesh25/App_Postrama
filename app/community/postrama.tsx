import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Heart,
  Megaphone,
  MessageSquare,
  Send,
  Sparkles,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/integrations/supabase/client";
import {
  checkIsAdmin,
  createPlatformAnnouncement,
  listPlatformAnnouncements,
} from "@/lib/data/batch2Repository";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

export default function PostramaCommunityScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [newPost, setNewPost] = useState("");
  const [posting, setPosting] = useState(false);

  const { data: isAdmin = false } = useQuery({
    queryKey: ["is-admin", user?.id],
    queryFn: () => checkIsAdmin(user?.id ?? null),
    enabled: Boolean(user?.id),
  });

  const { data: posts = [], isLoading, error } = useQuery({
    queryKey: ["postrama-announcements"],
    queryFn: listPlatformAnnouncements,
  });

  const handlePublish = async () => {
    if (!user?.id || !isAdmin || !newPost.trim()) return;
    setPosting(true);
    try {
      await createPlatformAnnouncement(user.id, newPost);
      setNewPost("");
      await queryClient.invalidateQueries({ queryKey: ["postrama-announcements"] });
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (
    postId: string,
    likes: { id: string; user_id: string }[]
  ) => {
    if (!isAuthenticated || !user?.id || !supabase) {
      router.push({ pathname: "/auth", params: { next: "/community/postrama" } });
      return;
    }
    const existing = likes.find((l) => l.user_id === user.id);
    if (existing) {
      await supabase.from("likes").delete().eq("id", existing.id);
    } else {
      await supabase.from("likes").insert({ post_id: postId, user_id: user.id });
    }
    await queryClient.invalidateQueries({ queryKey: ["postrama-announcements"] });
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/communities")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Image
          source={require("../../assets/postrama-logo.png")}
          style={{ width: 36, height: 36, borderRadius: 18 }}
          resizeMode="contain"
        />
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
              Postrama Official
            </Text>
            <View className="flex-row items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5">
              <Sparkles size={10} color="#fa8231" />
              <Text className="text-[10px] font-bold text-primary">Official</Text>
            </View>
          </View>
          <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
            Official announcements & platform updates
          </Text>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4 max-w-2xl self-center w-full">
        {isAdmin ? (
          <View className="rounded-2xl border border-primary/30 bg-card dark:bg-card-dark p-4 gap-3">
            <Text className="text-xs font-bold uppercase tracking-wider text-primary">
              Admin Announcement
            </Text>
            <TextInput
              value={newPost}
              onChangeText={setNewPost}
              placeholder="Share an official Postrama update..."
              placeholderTextColor="#78716c"
              multiline
              className="min-h-[80px] rounded-xl border border-border dark:border-border-dark bg-background dark:bg-background-dark p-3 text-sm text-foreground dark:text-foreground-dark"
            />
            <Pressable
              disabled={posting || !newPost.trim()}
              onPress={handlePublish}
              className={cn(
                "flex-row items-center justify-center gap-2 self-end rounded-full bg-primary px-5 py-2",
                (posting || !newPost.trim()) && "opacity-60"
              )}
            >
              {posting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Send size={14} color="#ffffff" />
              )}
              <Text className="text-xs font-bold text-white">Post Update</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load announcements."}
          </Text>
        ) : posts.length === 0 ? (
          <View className="items-center gap-2 py-16">
            <Megaphone size={40} color="#64748b" />
            <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
              No announcements yet
            </Text>
            <Text className="text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
              Official updates from Postrama will show up here.
            </Text>
          </View>
        ) : (
          posts.map((post) => {
            const liked = Boolean(
              user?.id && post.likes.some((l) => l.user_id === user.id)
            );
            return (
              <Pressable
                key={post.id}
                onPress={() =>
                  router.push({
                    pathname: "/post/[postId]",
                    params: { postId: post.id },
                  })
                }
                className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-3 active:opacity-90"
              >
                <View className="flex-row items-center gap-2.5">
                  <Image
                    source={require("../../assets/postrama-logo.png")}
                    style={{ width: 36, height: 36, borderRadius: 18 }}
                    resizeMode="contain"
                  />
                  <View>
                    <View className="flex-row items-center gap-1.5">
                      <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                        Postrama
                      </Text>
                      <Text className="text-[10px] font-bold text-primary">
                        OFFICIAL
                      </Text>
                    </View>
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      {formatRelativeTime(post.created_at)}
                    </Text>
                  </View>
                </View>

                <Text className="text-sm leading-6 text-foreground dark:text-foreground-dark">
                  {post.content}
                </Text>

                <View className="flex-row items-center gap-6 pt-1">
                  <Pressable
                    onPress={() => handleToggleLike(post.id, post.likes)}
                    className="flex-row items-center gap-1.5"
                  >
                    <Heart
                      size={16}
                      color={liked ? "#ef4444" : "#94a3b8"}
                      fill={liked ? "#ef4444" : "none"}
                    />
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      {post.likes.length}
                    </Text>
                  </Pressable>
                  <View className="flex-row items-center gap-1.5">
                    <MessageSquare size={16} color="#94a3b8" />
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      {post.commentCount}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
