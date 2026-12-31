import React from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, BookOpen, Clock, FileText } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { fetchBlogAuthorWithArticles } from "@/lib/data/batch2Repository";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

export default function BlogAuthorScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ["blog-author", username],
    queryFn: () => fetchBlogAuthorWithArticles(username ?? ""),
    enabled: Boolean(username),
  });

  const author = data?.author ?? null;
  const articles = data?.articles ?? [];

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/blog")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
          Blog
        </Text>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4 max-w-3xl self-center w-full">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-16" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load author."}
          </Text>
        ) : !author ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            Author not found.
          </Text>
        ) : (
          <>
            <View className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-5 gap-3">
              <View className="flex-row items-center gap-4">
                <Avatar
                  size="lg"
                  src={author.avatar_url}
                  fallback={author.display_name}
                />
                <View className="flex-1">
                  <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                    {author.display_name}
                  </Text>
                  <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                    @{author.username}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/profile/[username]",
                      params: { username: author.username },
                    })
                  }
                  className="rounded-full border border-border dark:border-border-dark px-3.5 py-2 active:opacity-80"
                >
                  <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
                    View Profile
                  </Text>
                </Pressable>
              </View>

              {author.bio ? (
                <Text className="text-sm leading-5 text-foreground/80 dark:text-foreground-dark/80">
                  {author.bio}
                </Text>
              ) : null}

              <View className="flex-row items-center gap-1.5">
                <FileText size={14} color="#94a3b8" />
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  {articles.length} {articles.length === 1 ? "article" : "articles"}
                </Text>
              </View>
            </View>

            {articles.length === 0 ? (
              <View className="items-center gap-2 py-16">
                <BookOpen size={36} color="#64748b" />
                <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                  No published articles yet.
                </Text>
              </View>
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
                  className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-2 active:opacity-85"
                >
                  <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
                    {article.title}
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="text-sm text-muted-foreground dark:text-muted-foreground-dark"
                  >
                    {article.excerpt}
                  </Text>
                  <View className="flex-row items-center justify-between pt-1">
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      {formatRelativeTime(article.published_at)}
                    </Text>
                    <View className="flex-row items-center gap-1">
                      <Clock size={12} color="#94a3b8" />
                      <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                        {article.read_time_minutes} min read
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
