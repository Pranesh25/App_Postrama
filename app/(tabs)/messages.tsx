import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  MessageSquare,
  MessageSquarePlus,
  Search as SearchIcon,
  Sparkles,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import {
  createGroupConversation,
  listConversations,
  listMessageableUsers,
  startConversationWithUser,
} from "@/lib/data/messagingRepository";
import type { PublicProfile } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

type InboxTab = "all" | "unread" | "requests";

/**
 * OLED Black Doodled/Zine Messages Inbox:
 * - Doodled header + "+ New" chat button
 * - Pill search bar + Active Now avatar strip
 * - All | Unread | Requests tabs
 * - Pinned Postrama OFFICIAL row
 * - Realtime sync on messages & conversations (zero refresh needed!)
 * - Split-pane preview shell on desktop (>= 860px)
 */
export default function MessagesScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;

  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<InboxTab>("all");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatMode, setNewChatMode] = useState<"direct" | "group">("direct");
  const [groupTitle, setGroupTitle] = useState("");
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Messages — Postrama";
    }
  }, []);

  const { data: conversations = [], isLoading, error } = useQuery({
    queryKey: ["conversations", userId, query],
    queryFn: () => listConversations(userId, query),
    enabled: Boolean(userId),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const { data: people = [] } = useQuery({
    queryKey: ["messageable-users", userId],
    queryFn: () => listMessageableUsers(userId ?? ""),
    enabled: newChatOpen && Boolean(userId),
  });

  // Supabase Realtime sync so new messages & unread counts update with ZERO refresh
  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase
      .channel(`inbox-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [userId, queryClient]);

  const filteredConversations = useMemo(() => {
    if (tab === "unread") return conversations.filter((c) => c.unread_count > 0);
    if (tab === "requests") return [];
    return conversations;
  }, [conversations, tab]);

  const unreadTotal = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0),
    [conversations]
  );

  const activeUsers = useMemo(
    () => conversations.filter((c) => c.is_online).slice(0, 10),
    [conversations]
  );

  const handleStartChat = async (person: PublicProfile) => {
    if (!userId) return;
    const conv = await startConversationWithUser(userId, person);
    setNewChatOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["conversations"] });
    router.push({
      pathname: "/messages/[conversationId]",
      params: { conversationId: conv.id },
    });
  };

  const toggleGroupMember = (id: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateGroup = async () => {
    if (!userId || creatingGroup) return;
    if (!groupTitle.trim()) {
      if (Platform.OS === "web") window.alert("Enter a group name.");
      return;
    }
    if (selectedGroupIds.length < 2) {
      if (Platform.OS === "web") window.alert("Select at least 2 members for a group.");
      return;
    }
    setCreatingGroup(true);
    try {
      const conv = await createGroupConversation(userId, groupTitle.trim(), selectedGroupIds);
      setNewChatOpen(false);
      setNewChatMode("direct");
      setGroupTitle("");
      setSelectedGroupIds([]);
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      router.push({
        pathname: "/messages/[conversationId]",
        params: { conversationId: conv.id },
      });
    } finally {
      setCreatingGroup(false);
    }
  };

  const renderInboxColumn = () => (
    <View
      style={{
        flex: isDesktop ? undefined : 1,
        width: isDesktop ? 360 : "100%",
        borderRightWidth: isDesktop ? 1 : 0,
        borderRightColor: "#1f1f22",
        backgroundColor: "#000000",
      }}
    >
      {/* Doodled Header */}
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View>
            <Text style={{ fontSize: 22, fontWeight: "900", color: "#f5f0e6", letterSpacing: -0.3 }}>
              Messages
            </Text>
            <Svg width={78} height={6} viewBox="0 0 78 6">
              <Path
                d="M1 3 Q10 0 20 3 T40 3 T60 3 T77 3"
                fill="none"
                stroke="#fa8231"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
          </View>

          <Pressable
            onPress={() => {
              if (!isAuthenticated) {
                router.push({ pathname: "/auth", params: { next: "/(tabs)/messages" } });
                return;
              }
              setNewChatOpen(true);
            }}
            style={({ pressed }) => [
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 999,
                backgroundColor: "#fa8231",
                paddingHorizontal: 14,
                paddingVertical: 8,
              },
              pressed && { opacity: 0.85 },
            ]}
          >
            <MessageSquarePlus size={14} color="#ffffff" />
            <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
              New
            </Text>
          </Pressable>
        </View>

        {/* Pill Search Bar */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            borderRadius: 999,
            borderWidth: 1.2,
            borderColor: "#2e2c2a",
            backgroundColor: "#131315",
            paddingHorizontal: 13,
            paddingVertical: 8,
          }}
        >
          <SearchIcon size={15} color="#78736c" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search conversations..."
            placeholderTextColor="#6e6a64"
            style={{ flex: 1, fontSize: 16, color: "#f5f0e6", padding: 0 }}
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <X size={15} color="#9e9890" />
            </Pressable>
          ) : null}
        </View>

        {/* Active Now Strip */}
        {activeUsers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexDirection: "row", gap: 12, paddingTop: 2 }}
          >
            {activeUsers.map((conv) => (
              <Pressable
                key={`act-${conv.id}`}
                onPress={() =>
                  router.push({
                    pathname: "/messages/[conversationId]",
                    params: { conversationId: conv.id },
                  })
                }
                style={{ alignItems: "center", gap: 4, width: 52 }}
              >
                <View
                  style={{
                    borderRadius: 999,
                    borderWidth: 2,
                    borderColor: "#10b981",
                    padding: 2,
                    position: "relative",
                  }}
                >
                  <Avatar
                    sizePx={42}
                    src={conv.other_user.avatar_url}
                    fallback={conv.other_user.display_name}
                  />
                  <View
                    style={{
                      position: "absolute",
                      right: 1,
                      bottom: 1,
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: "#10b981",
                      borderWidth: 2,
                      borderColor: "#000000",
                    }}
                  />
                </View>
                <Text numberOfLines={1} style={{ fontSize: 10.5, color: "#c8c2b8", fontWeight: "600" }}>
                  {conv.other_user.display_name.split(" ")[0]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {/* Filter Tabs: All | Unread | Requests */}
        <View style={{ flexDirection: "row", gap: 7 }}>
          {(
            [
              { id: "all", label: "All" },
              { id: "unread", label: unreadTotal > 0 ? `Unread (${unreadTotal})` : "Unread" },
              { id: "requests", label: "Requests" },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={{
                  borderRadius: 999,
                  borderWidth: 1.2,
                  borderColor: active ? "#c8a34b" : "#2e2c2a",
                  backgroundColor: active ? "rgba(200,163,75,0.16)" : "#131315",
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: active ? "800" : "600",
                    color: active ? "#c8a34b" : "#9e9890",
                  }}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Conversations List */}
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {!isAuthenticated ? (
          <View style={{ alignItems: "center", paddingHorizontal: 24, paddingVertical: 56, gap: 12 }}>
            <Text style={{ fontSize: 14, color: "#9e9890", textAlign: "center" }}>
              Sign in to view your direct messages.
            </Text>
            <Pressable
              onPress={() => router.push({ pathname: "/auth", params: { next: "/(tabs)/messages" } })}
              style={{
                borderRadius: 999,
                backgroundColor: "#fa8231",
                paddingHorizontal: 20,
                paddingVertical: 9,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>Sign In</Text>
            </Pressable>
          </View>
        ) : isLoading ? (
          <ActivityIndicator color="#fa8231" style={{ paddingVertical: 36 }} />
        ) : error ? (
          <View style={{ alignItems: "center", paddingHorizontal: 24, paddingVertical: 48, gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
              Couldn't load messages
            </Text>
            <Text style={{ fontSize: 12, color: "#9e9890", textAlign: "center" }}>
              {error instanceof Error ? error.message : "Backend unreachable"}
            </Text>
          </View>
        ) : (
          <>
            {/* Pinned Postrama Official Row */}
            {tab === "all" ? (
              <Pressable
                onPress={() => router.push("/messages/postrama")}
                style={({ pressed }) => [
                  {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingHorizontal: 16,
                    paddingVertical: 13,
                    backgroundColor: "rgba(200,163,75,0.06)",
                    borderBottomWidth: 1,
                    borderBottomColor: "#18181b",
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Image
                  source={require("../../assets/postrama-logo.png")}
                  style={{ width: 44, height: 44, borderRadius: 22 }}
                  resizeMode="contain"
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: "#ffffff" }}>
                      Postrama
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                        borderRadius: 999,
                        backgroundColor: "rgba(200,163,75,0.16)",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                      }}
                    >
                      <Sparkles size={9} color="#c8a34b" />
                      <Text style={{ fontSize: 9, fontWeight: "800", color: "#c8a34b" }}>
                        OFFICIAL
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 12, color: "#9e9890" }}>
                    Platform updates & announcements
                  </Text>
                </View>
              </Pressable>
            ) : null}

            {filteredConversations.length === 0 ? (
              <View style={{ alignItems: "center", paddingHorizontal: 24, paddingVertical: 52, gap: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#f5f0e6" }}>
                  {tab === "unread"
                    ? "You're all caught up!"
                    : tab === "requests"
                      ? "No message requests"
                      : "No conversations yet"}
                </Text>
                <Text style={{ fontSize: 12, color: "#78736c", textAlign: "center" }}>
                  {tab === "all" ? "Tap New above to start a chat." : ""}
                </Text>
              </View>
            ) : (
              filteredConversations.map((conv) => (
                <Pressable
                  key={conv.id}
                  onPress={() =>
                    router.push({
                      pathname: "/messages/[conversationId]",
                      params: { conversationId: conv.id },
                    })
                  }
                  style={({ pressed }) => [
                    {
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingHorizontal: 16,
                      paddingVertical: 13,
                      borderBottomWidth: 1,
                      borderBottomColor: "#141416",
                    },
                    pressed && { backgroundColor: "#131315" },
                  ]}
                >
                  <View style={{ position: "relative" }}>
                    <Avatar
                      size="md"
                      src={conv.other_user.avatar_url}
                      fallback={conv.other_user.display_name}
                    />
                    {conv.is_online ? (
                      <View
                        style={{
                          position: "absolute",
                          right: 0,
                          bottom: 0,
                          width: 11,
                          height: 11,
                          borderRadius: 6,
                          backgroundColor: "#10b981",
                          borderWidth: 2,
                          borderColor: "#000000",
                        }}
                      />
                    ) : null}
                  </View>

                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 14, fontWeight: "800", color: "#ffffff" }}>
                        {conv.other_user.display_name}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#78736c" }}>
                        {formatRelativeTime(conv.last_message_at)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          flex: 1,
                          fontSize: 12.5,
                          color: conv.unread_count > 0 ? "#f5f0e6" : "#9e9890",
                          fontWeight: conv.unread_count > 0 ? "700" : "400",
                        }}
                      >
                        {conv.last_message}
                      </Text>
                      {conv.unread_count > 0 ? (
                        <View
                          style={{
                            minWidth: 20,
                            height: 20,
                            borderRadius: 10,
                            backgroundColor: "#fa8231",
                            alignItems: "center",
                            justifyContent: "center",
                            paddingHorizontal: 6,
                          }}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: "900", color: "#ffffff" }}>
                            {conv.unread_count}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      <View style={{ flex: 1, flexDirection: "row" }}>
        {renderInboxColumn()}

        {/* Desktop Split-Pane Welcome Panel */}
        {isDesktop ? (
          <View
            style={{
              flex: 1,
              backgroundColor: "#050506",
              alignItems: "center",
              justifyContent: "center",
              padding: 32,
              gap: 10,
            }}
          >
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: "#131315",
                borderWidth: 1.4,
                borderColor: "#2e2c2a",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MessageSquare size={26} color="#fa8231" />
            </View>
            <Text style={{ fontSize: 18, fontWeight: "900", color: "#f5f0e6" }}>
              Select a conversation
            </Text>
            <Text style={{ fontSize: 13, color: "#78736c", textAlign: "center", maxWidth: 280 }}>
              Real-time DMs with photos, videos, GIFs, stickers, reactions, and voice notes.
            </Text>
            <Pressable
              onPress={() => {
                if (!isAuthenticated) {
                  router.push({ pathname: "/auth", params: { next: "/(tabs)/messages" } });
                  return;
                }
                setNewChatOpen(true);
              }}
              style={{
                marginTop: 6,
                borderRadius: 999,
                backgroundColor: "#fa8231",
                paddingHorizontal: 20,
                paddingVertical: 10,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
                Start a new chat ✦
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* New DM User Picker */}
      <Modal
        visible={newChatOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNewChatOpen(false)}
      >
        <Pressable
          onPress={() => setNewChatOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.78)",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 400,
              maxHeight: "75%",
              borderRadius: 22,
              borderWidth: 1.4,
              borderColor: "#c8a34b",
              backgroundColor: "#131315",
              padding: 16,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                {newChatMode === "group" ? "New Group" : "New Message"}
              </Text>
              <Pressable onPress={() => setNewChatOpen(false)} hitSlop={8}>
                <X size={17} color="#9e9890" />
              </Pressable>
            </View>

            {/* Direct | Group Toggle */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["direct", "group"] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setNewChatMode(m)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: newChatMode === m ? "#fa8231" : "#2e2c2a",
                    backgroundColor: newChatMode === m ? "rgba(250,130,49,0.18)" : "#0a0a0b",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: newChatMode === m ? "#fa8231" : "#9e9890" }}>
                    {m === "direct" ? "Direct Message" : "Create Group"}
                  </Text>
                </Pressable>
              ))}
            </View>

            {newChatMode === "group" ? (
              <TextInput
                value={groupTitle}
                onChangeText={setGroupTitle}
                placeholder="Group name (e.g. Indie Builders)"
                placeholderTextColor="#78736c"
                style={{
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  backgroundColor: "#0a0a0b",
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  color: "#f5f0e6",
                  fontSize: 13.5,
                }}
              />
            ) : null}

            <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 8 }}>
              {people.length === 0 ? (
                <Text style={{ fontSize: 13, color: "#9e9890", textAlign: "center", paddingVertical: 20 }}>
                  No members found yet.
                </Text>
              ) : (
                people.map((person) => {
                  const selected = selectedGroupIds.includes(person.id);
                  return (
                    <Pressable
                      key={person.id}
                      onPress={() =>
                        newChatMode === "group"
                          ? toggleGroupMember(person.id)
                          : void handleStartChat(person)
                      }
                      style={({ pressed }) => [
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor:
                            newChatMode === "group" && selected ? "#fa8231" : "#2e2c2a",
                          backgroundColor:
                            newChatMode === "group" && selected
                              ? "rgba(250,130,49,0.12)"
                              : "#0a0a0b",
                          padding: 10,
                        },
                        pressed && { borderColor: "#fa8231", opacity: 0.85 },
                      ]}
                    >
                      <Avatar size="sm" src={person.avatar_url} fallback={person.display_name} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}>
                          {person.display_name}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                          @{person.username}
                        </Text>
                      </View>
                      {newChatMode === "group" ? (
                        <Text style={{ fontSize: 12, fontWeight: "800", color: selected ? "#fa8231" : "#78736c" }}>
                          {selected ? "Added" : "Add"}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>

            {newChatMode === "group" ? (
              <Pressable
                onPress={() => void handleCreateGroup()}
                disabled={creatingGroup}
                style={{
                  borderRadius: 12,
                  backgroundColor: "#fa8231",
                  paddingVertical: 11,
                  alignItems: "center",
                  opacity: creatingGroup ? 0.7 : 1,
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#111111" }}>
                  {creatingGroup
                    ? "Creating…"
                    : `Create Group (${selectedGroupIds.length} selected)`}
                </Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
