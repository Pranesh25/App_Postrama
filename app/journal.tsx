import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Flame, NotebookPen, Plus, X } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import {
  addJournalEntry,
  computeJournalStreak,
  listJournalEntries,
} from "@/lib/data/contentRepository";
import { useAuth } from "@/providers/AuthProvider";

export default function JournalScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: entries = [], isLoading, error } = useQuery({
    queryKey: ["journal-entries", user?.id],
    queryFn: () => listJournalEntries(user?.id ?? null),
    enabled: Boolean(user?.id),
  });

  const streak = computeJournalStreak(entries);

  const handleSave = async () => {
    if (!user?.id) {
      router.push("/auth");
      return;
    }
    if (!title.trim() || !content.trim()) {
      Alert.alert("Missing fields", "Add both a title and reflection.");
      return;
    }
    setSaving(true);
    try {
      await addJournalEntry({ userId: user.id, title, content });
      setTitle("");
      setContent("");
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["journal-entries", user.id] });
    } catch (err) {
      Alert.alert(
        "Could not save entry",
        err instanceof Error ? err.message : "Try again."
      );
    } finally {
      setSaving(false);
    }
  };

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
          <NotebookPen size={18} color="#fa8231" />
          <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
            Journal
          </Text>
        </View>

        {isAuthenticated ? (
          <Button size="sm" onPress={() => setModalOpen(true)}>
            <Plus size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-white">Entry</Text>
          </Button>
        ) : null}
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
        {!isAuthenticated ? (
          <View className="items-center py-12 gap-3">
            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
              Sign in to access your private journal entries.
            </Text>
            <Button size="sm" onPress={() => router.push("/auth")}>
              Sign In
            </Button>
          </View>
        ) : isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load journal."}
          </Text>
        ) : (
          <>
            <View className="flex-row items-center gap-3 rounded-2xl border border-featured-border bg-featured-bg p-4">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-primary/20">
                <Flame size={22} color="#fa8231" />
              </View>
              <View>
                <Text className="text-xs uppercase tracking-wider text-featured-gold font-semibold">
                  Writing Streak
                </Text>
                <Text className="text-2xl font-bold text-featured-fg">
                  {streak} {streak === 1 ? "day" : "days"}
                </Text>
              </View>
            </View>

            {entries.length === 0 ? (
              <Text className="py-8 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                No entries yet. Tap Entry to start your journal.
              </Text>
            ) : (
              entries.map((entry) => (
                <View
                  key={entry.id}
                  className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-1.5"
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-semibold text-primary">
                      {entry.entry_date}
                    </Text>
                    <Text className="text-[10px] text-muted-foreground dark:text-muted-foreground-dark">
                      {entry.word_count ?? 0} words
                    </Text>
                  </View>
                  <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
                    {entry.title}
                  </Text>
                  <Text className="text-sm leading-5 text-muted-foreground dark:text-muted-foreground-dark">
                    {entry.content}
                  </Text>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/75 px-6">
          <View className="w-full max-w-sm rounded-2xl border border-border dark:border-border-dark bg-background dark:bg-card-dark p-5 gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                New Journal Entry
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <X size={18} color="#94a3b8" />
              </Pressable>
            </View>

            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title..."
              placeholderTextColor="#94a3b8"
              className="rounded-xl border border-border dark:border-border-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
            />
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder="Write your reflection..."
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
              className="min-h-[100px] rounded-xl border border-border dark:border-border-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
            />

            <Button onPress={handleSave} loading={saving}>
              Save Entry
            </Button>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
