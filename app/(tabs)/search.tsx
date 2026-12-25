import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import {
  Award,
  BookOpen,
  Film,
  Flame,
  Hash,
  Lightbulb,
  NotebookPen,
  Radio,
  Search as SearchIcon,
  ShoppingBag,
  Trophy,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { VerifiedTick } from "@/components/ui/Badge";
import { PostCard } from "@/components/feed/PostCard";
import {
  fetchTrendingHashtags,
  searchPostrama,
} from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { cn } from "@/lib/utils";

type SearchFilter = "users" | "posts" | "hashtags";

/**
 * Phase 3 — 1-to-1 mobile refactor of twttr-clone-central/src/pages/Search.tsx
 * with inline Trending hashtags discovery & link to /trending.
 */
export default function SearchScreen() {
  const { user } = useAuth();
  const currentUserId = user?.id ?? "";
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<SearchFilter>("users");

  const trimmed = query.trim();

  const { data: trendingRes, isLoading: loadingTrending } = useQuery({
    queryKey: ["trending-hashtags"],
    queryFn: fetchTrendingHashtags,
  });

  const { data: searchRes, isLoading: loadingSearch } = useQuery({
    queryKey: ["search-all", trimmed, currentUserId],
    queryFn: () => searchPostrama(trimmed, currentUserId || null),
    enabled: trimmed.length > 0,
  });

  const trendingTags = trendingRes?.data ?? [];
  const results = searchRes?.data ?? { users: [], posts: [], hashtags: [] };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      {/* Header + Search Input */}
      <View className="border-b border-border dark:border-border-dark px-4 py-3 gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
            Explore
          </Text>
          <Pressable
            onPress={() => router.push("/trending")}
            className="flex-row items-center gap-1 rounded-full bg-primary/15 px-3 py-1 active:opacity-80"
          >
            <Flame size={13} color="#fa8231" />
            <Text className="text-xs font-semibold text-primary">Trending</Text>
          </Pressable>
        </View>

        <View className="flex-row items-center gap-2 rounded-xl border border-border dark:border-border-dark bg-secondary/50 dark:bg-secondary-dark px-3 py-2">
          <SearchIcon size={16} color="#94a3b8" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search people, posts, or #hashtags..."
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 text-sm text-foreground dark:text-foreground-dark"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery("")}>
              <X size={16} color="#94a3b8" />
            </Pressable>
          )}
        </View>
      </View>

      {trimmed.length === 0 ? (
        <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
          {/* Postrama Hub shortcuts (Phase 5) */}
          <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground-dark">
            Discover Postrama
          </Text>
          <View className="flex-row flex-wrap gap-2.5 pb-2">
            {(
              [
                { label: "Blog", icon: BookOpen, path: "/blog" },
                { label: "Clips", icon: Film, path: "/clips" },
                { label: "The Itch", icon: Lightbulb, path: "/itch" },
                { label: "Journal", icon: NotebookPen, path: "/journal" },
                { label: "Ranks", icon: Trophy, path: "/leaderboards" },
                { label: "Badges", icon: Award, path: "/achievements" },
                { label: "Shop", icon: ShoppingBag, path: "/shop" },
                { label: "Live", icon: Radio, path: "/live" },
              ] as const
            ).map(({ label, icon: Icon, path }) => (
              <Pressable
                key={path}
                onPress={() => router.push(path as Href)}
                className="flex-row items-center gap-1.5 rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3.5 py-2.5 active:opacity-80"
              >
                <Icon size={14} color="#fa8231" />
                <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View className="flex-row items-center gap-2">
            <Flame size={16} color="#fa8231" />
            <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
              Trending Hashtags
            </Text>
          </View>

          {loadingTrending ? (
            <ActivityIndicator color="#fa8231" className="py-8" />
          ) : (
            trendingTags.map((item, idx) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  router.push({
                    pathname: "/hashtag/[tag]",
                    params: { tag: item.tag },
                  })
                }
                className="flex-row items-center justify-between rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-4 py-3.5 active:opacity-80"
              >
                <View className="flex-row items-center gap-3">
                  <Text className="w-6 text-xs font-bold text-muted-foreground dark:text-muted-foreground-dark">
                    #{idx + 1}
                  </Text>
                  <View>
                    <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                      #{item.tag}
                    </Text>
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      {item.usage_count}{" "}
                      {item.usage_count === 1 ? "post" : "posts"}
                    </Text>
                  </View>
                </View>
                <Hash size={16} color="#fa8231" />
              </Pressable>
            ))
          )}
        </ScrollView>
      ) : (
        <View className="flex-1">
          {/* Result Tabs */}
          <View className="flex-row border-b border-border dark:border-border-dark">
            {(
              [
                { id: "users", label: `People (${results.users.length})` },
                { id: "posts", label: `Posts (${results.posts.length})` },
                { id: "hashtags", label: `Tags (${results.hashtags.length})` },
              ] as { id: SearchFilter; label: string }[]
            ).map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                className="flex-1 items-center py-2.5"
              >
                <Text
                  className={cn(
                    "text-xs",
                    tab === t.id
                      ? "font-bold text-primary"
                      : "font-medium text-muted-foreground dark:text-muted-foreground-dark"
                  )}
                >
                  {t.label}
                </Text>
                <View
                  className={cn(
                    "mt-1 h-0.5 w-10 rounded-full",
                    tab === t.id ? "bg-primary" : "bg-transparent"
                  )}
                />
              </Pressable>
            ))}
          </View>

          <ScrollView className="flex-1">
            {loadingSearch ? (
              <ActivityIndicator color="#fa8231" className="py-10" />
            ) : tab === "users" ? (
              results.users.length === 0 ? (
                <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                  No people match "{trimmed}"
                </Text>
              ) : (
                results.users.map((u) => (
                  <Pressable
                    key={u.id}
                    onPress={() =>
                      router.push({
                        pathname: "/profile/[username]",
                        params: { username: u.username },
                      })
                    }
                    className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3.5 active:opacity-80"
                  >
                    <Avatar src={u.avatar_url} fallback={u.display_name} />
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1.5">
                        <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                          {u.display_name}
                        </Text>
                        {u.is_verified ? <VerifiedTick size={13} /> : null}
                      </View>
                      <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                        @{u.username}
                      </Text>
                      {u.bio ? (
                        <Text
                          numberOfLines={1}
                          className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground-dark"
                        >
                          {u.bio}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                ))
              )
            ) : tab === "posts" ? (
              results.posts.length === 0 ? (
                <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                  No posts match "{trimmed}"
                </Text>
              ) : (
                results.posts.map((post) => (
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
              )
            ) : results.hashtags.length === 0 ? (
              <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                No hashtags match "{trimmed}"
              </Text>
            ) : (
              results.hashtags.map((h) => (
                <Pressable
                  key={h.id}
                  onPress={() =>
                    router.push({
                      pathname: "/hashtag/[tag]",
                      params: { tag: h.tag },
                    })
                  }
                  className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3.5 active:opacity-80"
                >
                  <View className="flex-row items-center gap-2">
                    <Hash size={16} color="#fa8231" />
                    <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                      {h.tag}
                    </Text>
                  </View>
                  <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                    {h.usage_count} {h.usage_count === 1 ? "post" : "posts"}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
}
