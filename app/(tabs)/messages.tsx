import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  MessageSquarePlus,
  Search as SearchIcon,
  Sparkles,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import {
  listConversations,
  listMessageableUsers,
  startConversationWithUser,
} from "@/lib/data/messagingRepository";
import type { PublicProfile } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

/**
 * Phase 4 — Mobile refactor of twttr-clone-central/src/pages/Messages.tsx.
 */
export default function MessagesScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [query, setQuery] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);

  const { data: conversations = [], isLoading, error } = useQuery({
    queryKey: ["conversations", user?.id, query],
    queryFn: () => listConversations(user?.id ?? null, query),
    enabled: Boolean(user?.id),
  });

  const { data: people = [] } = useQuery({
    queryKey: ["messageable-users", user?.id],
    queryFn: () => listMessageableUsers(user?.id ?? ""),
    enabled: newChatOpen && Boolean(user?.id),
  });

  const handleStartChat = async (person: PublicProfile) => {
    if (!user?.id) return;
    const conv = await startConversationWithUser(user.id, person);
    setNewChatOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["conversations"] });
    router.push({
      pathname: "/messages/[conversationId]",
      params: { conversationId: conv.id },
    });
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="border-b border-border dark:border-border-dark px-4 py-3 gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
            Messages
          </Text>
          <Button
            size="sm"
            onPress={() => {
              if (!isAuthenticated) {
                router.push({
                  pathname: "/auth",
                  params: { next: "/(tabs)/messages" },
                });
                return;
              }
              setNewChatOpen(true);
            }}
          >
            <MessageSquarePlus size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-white">New</Text>
          </Button>
        </View>

        <View className="flex-row items-center gap-2 rounded-xl border border-border dark:border-border-dark bg-secondary/50 dark:bg-secondary-dark px-3 py-2">
          <SearchIcon size={16} color="#94a3b8" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search conversations..."
            placeholderTextColor="#94a3b8"
            className="flex-1 text-sm text-foreground dark:text-foreground-dark"
          />
          {query ? (
            <Pressable onPress={() => setQuery("")}>
              <X size={16} color="#94a3b8" />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView className="flex-1">
        {!isAuthenticated ? (
          <View className="items-center px-6 py-16 gap-3">
            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
              Sign in to view your direct messages.
            </Text>
            <Button
              size="sm"
              onPress={() =>
                router.push({
                  pathname: "/auth",
                  params: { next: "/(tabs)/messages" },
                })
              }
            >
              Sign In
            </Button>
          </View>
        ) : isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-10" />
        ) : error ? (
          <View className="items-center px-6 py-16 gap-2">
            <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
              Couldn't load messages
            </Text>
            <Text className="text-center text-xs text-muted-foreground dark:text-muted-foreground-dark">
              {error instanceof Error ? error.message : "Backend unreachable"}
            </Text>
          </View>
        ) : conversations.length === 0 ? (
          <View>
            <Pressable
              onPress={() => router.push("/messages/postrama")}
              className="flex-row items-center gap-3 border-b border-border dark:border-border-dark bg-primary/5 px-4 py-3.5 active:opacity-85"
            >
              <Image
                source={require("../../assets/postrama-logo.png")}
                style={{ width: 44, height: 44, borderRadius: 22 }}
                resizeMode="contain"
              />
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center gap-1.5">
                  <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                    Postrama
                  </Text>
                  <View className="flex-row items-center gap-0.5 rounded-full bg-primary/15 px-1.5 py-0.5">
                    <Sparkles size={10} color="#fa8231" />
                    <Text className="text-[9px] font-bold text-primary">
                      Official
                    </Text>
                  </View>
                </View>
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  Platform updates & announcements
                </Text>
              </View>
            </Pressable>
            <View className="items-center px-6 py-16">
              <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                No conversations yet. Tap New to start a chat!
              </Text>
            </View>
          </View>
        ) : (
          <>
            <Pressable
              onPress={() => router.push("/messages/postrama")}
              className="flex-row items-center gap-3 border-b border-border dark:border-border-dark bg-primary/5 px-4 py-3.5 active:opacity-85"
            >
              <Image
                source={require("../../assets/postrama-logo.png")}
                style={{ width: 44, height: 44, borderRadius: 22 }}
                resizeMode="contain"
              />
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center gap-1.5">
                  <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                    Postrama
                  </Text>
                  <View className="flex-row items-center gap-0.5 rounded-full bg-primary/15 px-1.5 py-0.5">
                    <Sparkles size={10} color="#fa8231" />
                    <Text className="text-[9px] font-bold text-primary">
                      Official
                    </Text>
                  </View>
                </View>
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  Platform updates & announcements
                </Text>
              </View>
            </Pressable>
            {conversations.map((conv) => (
            <Pressable
              key={conv.id}
              onPress={() =>
                router.push({
                  pathname: "/messages/[conversationId]",
                  params: { conversationId: conv.id },
                })
              }
              className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3.5 active:bg-secondary/40 dark:active:bg-secondary-dark"
            >
              <View className="relative">
                <Avatar
                  size="md"
                  src={conv.other_user.avatar_url}
                  fallback={conv.other_user.display_name}
                />
                {conv.is_online ? (
                  <View className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background dark:border-background-dark bg-emerald-500" />
                ) : null}
              </View>

              <View className="flex-1">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                    {conv.other_user.display_name}
                  </Text>
                  <Text className="text-[11px] text-muted-foreground dark:text-muted-foreground-dark">
                    {formatRelativeTime(conv.last_message_at)}
                  </Text>
                </View>

                <View className="mt-0.5 flex-row items-center justify-between gap-2">
                  <Text
                    numberOfLines={1}
                    className={`flex-1 text-xs ${
                      conv.unread_count > 0
                        ? "font-semibold text-foreground dark:text-foreground-dark"
                        : "text-muted-foreground dark:text-muted-foreground-dark"
                    }`}
                  >
                    {conv.last_message}
                  </Text>
                  {conv.unread_count > 0 ? (
                    <View className="h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5">
                      <Text className="text-[10px] font-bold text-white">
                        {conv.unread_count}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))}
          </>
        )}
      </ScrollView>

      {/* New DM User Picker */}
      <Modal
        visible={newChatOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNewChatOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/75 px-6">
          <View className="w-full max-w-sm rounded-2xl border border-border dark:border-border-dark bg-background dark:bg-card-dark p-4 gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
                New Message
              </Text>
              <Pressable onPress={() => setNewChatOpen(false)}>
                <X size={18} color="#94a3b8" />
              </Pressable>
            </View>

            {people.map((person) => (
              <Pressable
                key={person.id}
                onPress={() => handleStartChat(person)}
                className="flex-row items-center gap-3 rounded-xl border border-border dark:border-border-dark p-3 active:opacity-80"
              >
                <Avatar size="sm" src={person.avatar_url} fallback={person.display_name} />
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                    {person.display_name}
                  </Text>
                  <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                    @{person.username}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
