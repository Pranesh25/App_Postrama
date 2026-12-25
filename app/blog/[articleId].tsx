import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { ArrowLeft, Clock, Share2 } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { fetchArticleById } from "@/lib/data/contentRepository";
import { getAppUrl } from "@/lib/utils/appUrl";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

/**
 * Phase 5 — Distraction-free read-only article viewer.
 */
export default function BlogArticleScreen() {
  const { articleId } = useLocalSearchParams<{ articleId: string }>();

  const { data: article, isLoading } = useQuery({
    queryKey: ["blog-article", articleId],
    queryFn: () => fetchArticleById(articleId || ""),
    enabled: Boolean(articleId),
  });

  const handleShare = async () => {
    if (!article) return;
    await Share.share({
      message: `${article.title}\n${getAppUrl()}/blog/${article.id}`,
    }).catch(() => {});
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/blog" as Href)
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>

        <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
          Article
        </Text>

        <Pressable
          onPress={handleShare}
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <Share2 size={18} color="#fa8231" />
        </Pressable>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#fa8231" />
        </View>
      ) : !article ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-base font-semibold text-foreground dark:text-foreground-dark">
            Article not found
          </Text>
        </View>
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="p-5 gap-4">
          <View className="flex-row flex-wrap gap-1.5">
            {article.tags.map((t) => (
              <View key={t} className="rounded-full bg-primary/15 px-2.5 py-0.5">
                <Text className="text-[11px] font-semibold text-primary">
                  {t}
                </Text>
              </View>
            ))}
          </View>

          <Text className="text-2xl font-bold leading-8 text-foreground dark:text-foreground-dark">
            {article.title}
          </Text>

          <Pressable
            onPress={() =>
              router.push({
                pathname: "/profile/[username]",
                params: { username: article.author.username },
              })
            }
            className="flex-row items-center gap-3 border-y border-border dark:border-border-dark py-3"
          >
            <Avatar
              size="sm"
              src={article.author.avatar_url}
              fallback={article.author.display_name}
            />
            <View className="flex-1">
              <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                {article.author.display_name}
              </Text>
              <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                @{article.author.username} ·{" "}
                {formatRelativeTime(article.published_at)}
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Clock size={12} color="#94a3b8" />
              <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                {article.read_time_minutes} min
              </Text>
            </View>
          </Pressable>

          <View className="gap-4 pb-8">
            {article.body.split("\n\n").map((para, idx) => (
              <Text
                key={idx}
                className="text-[15px] leading-7 text-foreground dark:text-foreground-dark"
              >
                {para}
              </Text>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
