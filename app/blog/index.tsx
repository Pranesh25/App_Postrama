import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Archive, ArrowLeft, BookOpen, Clock, PenSquare } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { listPublishedArticles } from "@/lib/data/contentRepository";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

const TAGS = ["All", "Tech", "Design", "Business", "Opinion", "Education"];

/**
 * Phase 5 — Read-only mobile Blog feed (published articles only per AGENTS.md).
 */
export default function BlogScreen() {
  const [selectedTag, setSelectedTag] = useState("All");

  const { data: articles = [], isLoading, error } = useQuery({
    queryKey: ["blog-articles", selectedTag],
    queryFn: () =>
      listPublishedArticles(selectedTag === "All" ? null : selectedTag),
  });

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)/search")
            }
            className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          >
            <ArrowLeft size={20} color="#fa8231" />
          </Pressable>
          <BookOpen size={18} color="#fa8231" />
          <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
            Postrama Blog
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => router.push("/blog/archive")}
            className="h-9 w-9 items-center justify-center rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark active:opacity-80"
            accessibilityLabel="Blog archive"
          >
            <Archive size={16} color="#94a3b8" />
          </Pressable>
          <Pressable
            onPress={() => router.push("/blog/write")}
            className="flex-row items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 active:opacity-85"
          >
            <PenSquare size={14} color="#ffffff" />
            <Text className="text-xs font-bold text-white">Write</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="max-h-14 border-b border-border dark:border-border-dark"
        contentContainerClassName="flex-row items-center gap-2 px-4 py-2.5"
      >
        {TAGS.map((tag) => {
          const active = selectedTag === tag;
          return (
            <Pressable
              key={tag}
              onPress={() => setSelectedTag(tag)}
              className={cn(
                "rounded-full border px-3.5 py-1.5",
                active
                  ? "border-primary bg-primary"
                  : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
              )}
            >
              <Text
                className={cn(
                  "text-xs font-semibold",
                  active
                    ? "text-white"
                    : "text-foreground dark:text-foreground-dark"
                )}
              >
                {tag}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load articles."}
          </Text>
        ) : articles.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No published articles in {selectedTag}.
          </Text>
        ) : (
          articles.map((article) => (
            <Pressable
              key={article.id}
              onPress={() =>
                router.push({
                  pathname: "/blog/[articleId]",
                  params: { articleId: article.id },
                })
              }
              className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-2.5 active:opacity-85"
            >
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  router.push({
                    pathname: "/blog/author/[username]",
                    params: { username: article.author.username },
                  });
                }}
                className="flex-row items-center gap-2 self-start"
              >
                <Avatar
                  size="xs"
                  src={article.author.avatar_url}
                  fallback={article.author.display_name}
                />
                <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
                  {article.author.display_name}
                </Text>
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  · {formatRelativeTime(article.published_at)}
                </Text>
              </Pressable>

              <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
                {article.title}
              </Text>
              <Text
                numberOfLines={2}
                className="text-sm leading-5 text-muted-foreground dark:text-muted-foreground-dark"
              >
                {article.excerpt}
              </Text>

              <View className="flex-row items-center justify-between pt-1">
                <View className="flex-row gap-1.5">
                  {article.tags.map((t) => (
                    <View
                      key={t}
                      className="rounded-full bg-primary/15 px-2.5 py-0.5"
                    >
                      <Text className="text-[10px] font-semibold text-primary">
                        {t}
                      </Text>
                    </View>
                  ))}
                </View>

                <View className="flex-row items-center gap-1">
                  <Clock size={12} color="#94a3b8" />
                  <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                    {article.read_time_minutes} min read
                  </Text>
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
