import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import {
  ArrowLeft,
  AtSign,
  Bell,
  CheckCheck,
  Heart,
  Mail,
  MessageCircle,
  Settings,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";
const MUTED = "#9e9890";
const CARD = "#131315";
const BORDER = "#2e2c2a";

interface NotificationRow {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: string;
  title: string;
  body: string | null;
  reference_type: string | null;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
  actor_avatar: string | null;
  actor_name: string;
  actor_username: string | null;
}

function getTypeMeta(type: string) {
  switch (type) {
    case "like":
      return { Icon: Heart, color: "#fa8231", bg: "rgba(250,130,49,0.16)" };
    case "comment":
    case "reply":
      return { Icon: MessageCircle, color: "#60a5fa", bg: "rgba(96,165,250,0.14)" };
    case "follow":
      return { Icon: UserPlus, color: "#10b981", bg: "rgba(16,185,129,0.14)" };
    case "dm":
      return { Icon: Mail, color: "#c8a34b", bg: "rgba(200,163,75,0.16)" };
    case "community_post":
    case "community_join":
      return { Icon: Users, color: "#a78bfa", bg: "rgba(167,139,250,0.15)" };
    case "mention":
      return { Icon: AtSign, color: "#f472b6", bg: "rgba(244,114,182,0.15)" };
    default:
      return { Icon: Bell, color: ORANGE, bg: "rgba(250,130,49,0.14)" };
  }
}

export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const userId = user?.id ?? "";
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Notifications — Postrama";
    }
  }, []);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["notifications-list", userId],
    queryFn: async (): Promise<NotificationRow[]> => {
      if (!supabase || !userId) return [];
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error || !data || data.length === 0) return [];

      const actorIds = Array.from(
        new Set(data.map((r) => r.actor_id).filter(Boolean) as string[])
      );
      const profMap = new Map<
        string,
        { display_name: string; username: string | null; avatar_url: string | null }
      >();
      if (actorIds.length > 0) {
        const { data: profs } = await supabase
          .from("public_profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", actorIds);
        (profs ?? []).forEach((p) => {
          if (p.id) {
            profMap.set(p.id, {
              display_name: p.display_name ?? p.username ?? "Member",
              username: p.username ?? null,
              avatar_url: p.avatar_url ?? null,
            });
          }
        });
      }

      return data.map((r) => {
        const actor = r.actor_id ? profMap.get(r.actor_id) : undefined;
        return {
          id: r.id,
          user_id: r.user_id,
          actor_id: r.actor_id,
          type: r.type,
          title: r.title ?? "Notification",
          body: r.body,
          reference_type: r.reference_type,
          reference_id: r.reference_id,
          is_read: Boolean(r.is_read),
          created_at: r.created_at,
          actor_avatar: actor?.avatar_url ?? null,
          actor_name: actor?.display_name ?? "Postrama",
          actor_username: actor?.username ?? null,
        };
      });
    },
    enabled: Boolean(userId),
  });

  // Supabase Realtime for instant updates
  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase
      .channel(`notif-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["notifications-list", userId] });
          void queryClient.invalidateQueries({ queryKey: ["unread-notifications"] });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [userId, queryClient]);

  const unreadCount = useMemo(() => rows.filter((r) => !r.is_read).length, [rows]);
  const visibleRows = useMemo(
    () => (filter === "unread" ? rows.filter((r) => !r.is_read) : rows),
    [rows, filter]
  );

  const markOneRead = async (id: string) => {
    if (!supabase || !userId) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", userId);
    void queryClient.invalidateQueries({ queryKey: ["notifications-list", userId] });
    void queryClient.invalidateQueries({ queryKey: ["unread-notifications"] });
  };

  const handleMarkAllRead = async () => {
    if (!supabase || !userId || busy || unreadCount === 0) return;
    setBusy(true);
    try {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .eq("is_read", false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notifications-list", userId] }),
        queryClient.invalidateQueries({ queryKey: ["unread-notifications"] }),
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleClearRead = async () => {
    if (!supabase || !userId || busy) return;
    const readCount = rows.filter((r) => r.is_read).length;
    if (readCount === 0) return;
    if (Platform.OS === "web" && !window.confirm(`Clear ${readCount} read notifications?`)) {
      return;
    }
    setBusy(true);
    try {
      await supabase
        .from("notifications")
        .delete()
        .eq("user_id", userId)
        .eq("is_read", true);
      await queryClient.invalidateQueries({ queryKey: ["notifications-list", userId] });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOne = async (id: string) => {
    if (!supabase || !userId) return;
    await supabase.from("notifications").delete().eq("id", id).eq("user_id", userId);
    void queryClient.invalidateQueries({ queryKey: ["notifications-list", userId] });
    void queryClient.invalidateQueries({ queryKey: ["unread-notifications"] });
  };

  const handleOpen = async (item: NotificationRow) => {
    if (!item.is_read) {
      await markOneRead(item.id);
    }
    if (item.reference_type === "post" && item.reference_id) {
      router.push({ pathname: "/post/[postId]", params: { postId: item.reference_id } });
    } else if (item.reference_type === "conversation" && item.reference_id) {
      router.push({
        pathname: "/messages/[conversationId]",
        params: { conversationId: item.reference_id },
      });
    } else if (item.reference_type === "community" && item.reference_id) {
      router.push({
        pathname: "/community/[communityId]",
        params: { communityId: item.reference_id },
      });
    } else if (item.reference_type === "profile" && item.actor_username) {
      router.push({
        pathname: "/profile/[username]",
        params: { username: item.actor_username },
      });
    }
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={ORANGE} />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <Bell size={38} color={GOLD} />
          <Text style={{ fontSize: 19, fontWeight: "800", color: TEXT }}>
            Sign in to view notifications
          </Text>
          <Pressable
            onPress={() => router.push({ pathname: "/auth", params: { next: "/notifications" } })}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.iconBtn}
        >
          <ArrowLeft size={18} color={TEXT} />
        </Pressable>
        <Text style={styles.headerTitle}>Notifications</Text>
        {unreadCount > 0 ? (
          <View style={styles.unreadPill}>
            <Text style={styles.unreadPillText}>{unreadCount}</Text>
          </View>
        ) : null}
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => router.push("/(tabs)/settings" as Href)}
          accessibilityLabel="Notification settings"
          style={styles.iconBtn}
        >
          <Settings size={16} color={GOLD} />
        </Pressable>
      </View>

      {/* Filter & Actions Row */}
      <View style={styles.toolbar}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(
            [
              ["all", `All (${rows.length})`],
              ["unread", `Unread (${unreadCount})`],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <Pressable
                key={key}
                onPress={() => setFilter(key)}
                style={[
                  styles.filterPill,
                  active && { borderColor: ORANGE, backgroundColor: "rgba(250,130,49,0.14)" },
                ]}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: active ? ORANGE : MUTED }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          {unreadCount > 0 ? (
            <Pressable
              onPress={() => void handleMarkAllRead()}
              disabled={busy}
              style={styles.actionBtn}
            >
              <CheckCheck size={13} color={ORANGE} />
              <Text style={styles.actionBtnText}>Mark all read</Text>
            </Pressable>
          ) : null}
          {rows.some((r) => r.is_read) ? (
            <Pressable
              onPress={() => void handleClearRead()}
              disabled={busy}
              style={styles.actionBtn}
            >
              <Trash2 size={13} color={MUTED} />
              <Text style={[styles.actionBtnText, { color: MUTED }]}>Clear read</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* List */}
      <ScrollView contentContainerStyle={styles.listContent}>
        {isLoading ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator color={ORANGE} />
          </View>
        ) : visibleRows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Bell size={28} color={MUTED} />
            <Text style={{ fontSize: 15, fontWeight: "700", color: TEXT }}>
              {filter === "unread" ? "You're all caught up!" : "No notifications yet"}
            </Text>
            <Text style={{ fontSize: 13, color: MUTED, textAlign: "center" }}>
              Likes, comments, replies, follows, DMs, and community activity will appear here in real time.
            </Text>
          </View>
        ) : (
          visibleRows.map((item) => {
            const { Icon, color, bg } = getTypeMeta(item.type);
            return (
              <Pressable
                key={item.id}
                onPress={() => void handleOpen(item)}
                style={[
                  styles.itemCard,
                  !item.is_read && styles.itemCardUnread,
                ]}
              >
                <View style={{ position: "relative" }}>
                  <Avatar size="sm" src={item.actor_avatar} fallback={item.actor_name} />
                  <View
                    style={{
                      position: "absolute",
                      right: -4,
                      bottom: -4,
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      backgroundColor: bg,
                      borderWidth: 1,
                      borderColor: "#000000",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={11} color={color} />
                  </View>
                </View>

                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  {item.body ? (
                    <Text numberOfLines={2} style={styles.itemBody}>
                      {item.body}
                    </Text>
                  ) : null}
                  <Text style={styles.itemTime}>{formatRelativeTime(item.created_at)}</Text>
                </View>

                <View style={{ alignItems: "center", gap: 10 }}>
                  {!item.is_read ? <View style={styles.unreadDot} /> : null}
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      void handleDeleteOne(item.id);
                    }}
                    hitSlop={8}
                    style={{ padding: 4 }}
                  >
                    <Trash2 size={13} color={MUTED} />
                  </Pressable>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f22",
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: TEXT },
  unreadPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: ORANGE,
  },
  unreadPillText: { fontSize: 11.5, fontWeight: "900", color: "#111111" },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f22",
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  actionBtnText: { fontSize: 12, fontWeight: "700", color: ORANGE },
  listContent: {
    padding: 14,
    gap: 10,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  emptyCard: {
    backgroundColor: CARD,
    borderWidth: 1.2,
    borderColor: BORDER,
    borderRadius: 18,
    padding: 32,
    alignItems: "center",
    gap: 10,
  },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  itemCardUnread: {
    borderColor: GOLD,
    backgroundColor: "rgba(250,130,49,0.08)",
  },
  itemTitle: { fontSize: 13.5, fontWeight: "700", color: TEXT },
  itemBody: { fontSize: 12.5, color: "#d6d0c6", lineHeight: 18 },
  itemTime: { fontSize: 11, color: MUTED, marginTop: 2 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ORANGE },
  primaryBtn: {
    backgroundColor: ORANGE,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: { fontSize: 14, fontWeight: "800", color: "#111111" },
});
