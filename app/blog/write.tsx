import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, BookOpen, Clock, Save, Send } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BLOG_CATEGORIES,
  createOrPublishArticle,
  estimateReadTime,
} from "@/lib/data/batch2Repository";
import { useAuth } from "@/providers/AuthProvider";
import { cn } from "@/lib/utils";

export default function BlogWriteScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>(["Tech"]);
  const [savingMode, setSavingMode] = useState<"draft" | "published" | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSave = async (status: "draft" | "published") => {
    if (!isAuthenticated || !user?.id) {
      router.push({ pathname: "/auth", params: { next: "/blog/write" } });
      return;
    }
    if (!title.trim() || !content.trim()) {
      setFeedback({ text: "Please add both a title and article content.", isError: true });
      return;
    }

    setSavingMode(status);
    setFeedback(null);
    try {
      const created = await createOrPublishArticle({
        userId: user.id,
        title,
        content,
        summary,
        tags: selectedTags,
        status,
      });
      await queryClient.invalidateQueries({ queryKey: ["blog-articles"] });
      await queryClient.invalidateQueries({ queryKey: ["blog-archive"] });

      if (status === "published") {
        router.replace({
          pathname: "/blog/[articleId]",
          params: { articleId: created.id },
        });
      } else {
        setFeedback({ text: "Draft saved successfully.", isError: false });
      }
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Could not save article.",
        isError: true,
      });
    } finally {
      setSavingMode(null);
    }
  };

  const readMins = estimateReadTime(content);

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <View className="flex-row items-center gap-2.5">
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/blog")
            }
            className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          >
            <ArrowLeft size={20} color="#fa8231" />
          </Pressable>
          <BookOpen size={18} color="#fa8231" />
          <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
            Write Article
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            disabled={savingMode !== null}
            onPress={() => handleSave("draft")}
            className="flex-row items-center gap-1.5 rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3.5 py-2 active:opacity-80"
          >
            {savingMode === "draft" ? (
              <ActivityIndicator size="small" color="#fa8231" />
            ) : (
              <Save size={14} color="#94a3b8" />
            )}
            <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
              Draft
            </Text>
          </Pressable>

          <Pressable
            disabled={savingMode !== null}
            onPress={() => handleSave("published")}
            className="flex-row items-center gap-1.5 rounded-full bg-primary px-4 py-2 active:opacity-85"
          >
            {savingMode === "published" ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Send size={14} color="#ffffff" />
            )}
            <Text className="text-xs font-bold text-white">Publish</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4 max-w-3xl self-center w-full">
        {feedback ? (
          <View
            className={cn(
              "rounded-xl border px-3.5 py-2.5",
              feedback.isError
                ? "border-destructive/40 bg-destructive/10"
                : "border-emerald-500/40 bg-emerald-500/10"
            )}
          >
            <Text
              className={cn(
                "text-xs font-medium",
                feedback.isError ? "text-destructive" : "text-emerald-500"
              )}
            >
              {feedback.text}
            </Text>
          </View>
        ) : null}

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Article title..."
          placeholderTextColor="#78716c"
          className="text-2xl font-extrabold text-foreground dark:text-foreground-dark py-2"
        />

        <TextInput
          value={summary}
          onChangeText={setSummary}
          placeholder="Short summary / meta description (optional)"
          placeholderTextColor="#78716c"
          className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
        />

        <View className="gap-2">
          <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground-dark">
            Categories
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {BLOG_CATEGORIES.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <Pressable
                  key={tag}
                  onPress={() => toggleTag(tag)}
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
          </View>
        </View>

        <View className="flex-row items-center gap-1.5">
          <Clock size={12} color="#94a3b8" />
          <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
            Estimated read time: {readMins} min
          </Text>
        </View>

        <TextInput
          value={content}
          onChangeText={setContent}
          placeholder="Start writing your story..."
          placeholderTextColor="#78716c"
          multiline
          textAlignVertical="top"
          className="min-h-[320px] rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 text-base leading-6 text-foreground dark:text-foreground-dark"
        />
      </ScrollView>
    </SafeAreaView>
  );
}
