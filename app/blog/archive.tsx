import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Archive, ArrowLeft, Clock } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BLOG_CATEGORIES,
  listBlogArchive,
  type ArchiveArticleRow,
} from "@/lib/data/batch2Repository";
import { cn } from "@/lib/utils";

function monthKey(iso: string | null): string {
  if (!iso) return "undated";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "undated";
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  if (key === "undated") return "Other published articles";
  return new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function BlogArchiveScreen() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["blog-archive", selectedCategory],
    queryFn: () => listBlogArchive(selectedCategory),
  });

  const groups = useMemo(() => {
    const map = new Map<string, ArchiveArticleRow[]>();
    for (const row of rows) {
      const k = monthKey(row.published_at);
      const list = map.get(k) ?? [];
      list.push(row);
      map.set(k, list);
    }
    return Array.from(map.entries()).map(([month, articles]) => ({
      month,
      articles,
    }));
  }, [rows]);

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
        <Archive size={18} color="#fa8231" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Blog Archive
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="max-h-14 border-b border-border dark:border-border-dark"
        contentContainerClassName="flex-row items-center gap-2 px-4 py-2.5"
      >
        {(["All", ...BLOG_CATEGORIES] as const).map((cat) => {
          const active = selectedCategory === cat;
          return (
            <Pressable
              key={cat}
              onPress={() => setSelectedCategory(cat)}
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
                {cat}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-5 max-w-3xl self-center w-full">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Articles could not be loaded."}
          </Text>
        ) : groups.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No published articles yet.
          </Text>
        ) : (
          groups.map((group) => (
            <View key={group.month} className="gap-2.5">
              <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                {monthLabel(group.month)} ({group.articles.length})
              </Text>
              <View className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark overflow-hidden">
                {group.articles.map((article, idx) => (
                  <Pressable
                    key={article.id}
                    onPress={() =>
                      router.push({
                        pathname: "/blog/[articleId]",
                        params: { articleId: article.id },
                      })
                    }
                    className={cn(
                      "p-4 gap-1.5 active:bg-muted/40 dark:active:bg-muted-dark/40",
                      idx > 0 && "border-t border-border dark:border-border-dark"
                    )}
                  >
                    <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                      {article.title}
                    </Text>
                    {article.meta_description ? (
                      <Text
                        numberOfLines={2}
                        className="text-xs text-muted-foreground dark:text-muted-foreground-dark"
                      >
                        {article.meta_description}
                      </Text>
                    ) : null}
                    <View className="flex-row items-center gap-3 pt-0.5">
                      {article.published_at ? (
                        <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                          {new Date(article.published_at).toLocaleDateString("en", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </Text>
                      ) : null}
                      <View className="flex-row items-center gap-1">
                        <Clock size={11} color="#94a3b8" />
                        <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                          {article.read_time_minutes} min read
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
