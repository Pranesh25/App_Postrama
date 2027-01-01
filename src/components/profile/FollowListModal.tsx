import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Ban, Search, X } from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { blockUser } from "@/lib/data/blockRepository";
import { toggleFollowUser } from "@/lib/data/postRepository";

type FollowUserRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  is_following: boolean;
  follows_me: boolean;
};

interface FollowListModalProps {
  visible: boolean;
  onClose: () => void;
  profileUserId: string;
  mode: "followers" | "following";
  viewerId: string;
  isOwnProfile: boolean;
}

export function FollowListModal({
  visible,
  onClose,
  profileUserId,
  mode,
  viewerId,
  isOwnProfile,
}: FollowListModalProps) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["follow-list", profileUserId, mode, viewerId],
    queryFn: async (): Promise<FollowUserRow[]> => {
      if (!supabase || !profileUserId) return [];
      const col = mode === "followers" ? "following_id" : "follower_id";
      const pickCol = mode === "followers" ? "follower_id" : "following_id";
      const { data: edgeRows, error } = await supabase
        .from("follows")
        .select("follower_id, following_id")
        .eq(col, profileUserId)
        .limit(100);
      if (error || !edgeRows || edgeRows.length === 0) return [];

      const ids = Array.from(
        new Set(edgeRows.map((r) => (r as Record<string, string>)[pickCol]).filter(Boolean))
      );
      if (ids.length === 0) return [];

      const [profsRes, viewerFollowingRes, viewerFollowersRes] = await Promise.all([
        supabase
          .from("public_profiles")
          .select("id, username, display_name, avatar_url")
          .in("id", ids),
        viewerId
          ? supabase
              .from("follows")
              .select("following_id")
              .eq("follower_id", viewerId)
              .in("following_id", ids)
          : Promise.resolve({ data: [] as { following_id: string }[] }),
        viewerId
          ? supabase
              .from("follows")
              .select("follower_id")
              .eq("following_id", viewerId)
              .in("follower_id", ids)
          : Promise.resolve({ data: [] as { follower_id: string }[] }),
      ]);

      const followingSet = new Set(
        (viewerFollowingRes.data ?? []).map((r) => r.following_id)
      );
      const followsMeSet = new Set(
        (viewerFollowersRes.data ?? []).map((r) => r.follower_id)
      );

      const handleBlock = async (target: FollowUserRow) => {
    if (!viewerId || busyId) return;
    const confirmed =
      Platform.OS === "web"
        ? window.confirm(
            `Block @${target.username}? You and @${target.username} won't see each other's posts, comments, videos, or messages.`
          )
        : true;
    if (!confirmed) return;

    setBusyId(target.id);
    try {
      await blockUser(viewerId, target.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["follow-list"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["pilot-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["blocked-users"] }),
      ]);
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = searchQuery.trim()
    ? users.filter((u) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          u.username.toLowerCase().includes(q) ||
          u.display_name.toLowerCase().includes(q)
        );
      })
    : users;

  return (profsRes.data ?? []).map((p) => ({
        id: p.id!,
        username: p.username ?? "member",
        display_name: p.display_name ?? p.username ?? "Member",
        avatar_url: p.avatar_url ?? null,
        is_following: followingSet.has(p.id!),
        follows_me: followsMeSet.has(p.id!),
      }));
    },
    enabled: Boolean(visible && profileUserId),
  });

  const handleToggleFollow = async (target: FollowUserRow) => {
    if (!viewerId || busyId) return;
    setBusyId(target.id);
    try {
      await toggleFollowUser(target.id, viewerId, target.is_following);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["follow-list"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["following-ids"] }),
      ]);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveFollower = async (target: FollowUserRow) => {
    if (!supabase || !viewerId || busyId) return;
    const confirmed =
      Platform.OS === "web"
        ? window.confirm(`Remove @${target.username} from your followers?`)
        : true;
    if (!confirmed) return;

    setBusyId(target.id);
    try {
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", target.id)
        .eq("following_id", profileUserId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["follow-list"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-detail"] }),
      ]);
    } finally {
      setBusyId(null);
    }
  };

  const handleBlock = async (target: FollowUserRow) => {
    if (!viewerId || busyId) return;
    const confirmed =
      Platform.OS === "web"
        ? window.confirm(
            `Block @${target.username}? You and @${target.username} won't see each other's posts, comments, videos, or messages.`
          )
        : true;
    if (!confirmed) return;

    setBusyId(target.id);
    try {
      await blockUser(viewerId, target.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["follow-list"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["pilot-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["blocked-users"] }),
      ]);
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = searchQuery.trim()
    ? users.filter((u) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          u.username.toLowerCase().includes(q) ||
          u.display_name.toLowerCase().includes(q)
        );
      })
    : users;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.75)",
          justifyContent: "center",
          alignItems: "center",
          padding: 16,
        }}
      >
        <Pressable
          onPress={() => {}}
          style={{
            width: "100%",
            maxWidth: 440,
            maxHeight: "75%",
            borderRadius: 18,
            borderWidth: 1.2,
            borderColor: "#2e2c2a",
            backgroundColor: "#131315",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 16,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: "#22201e",
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
              {mode === "followers" ? "Followers" : "Following"}
            </Text>
            <Pressable
              onPress={onClose}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#1f1f22",
              }}
            >
              <X size={16} color="#f5f0e6" />
            </Pressable>
          </View>

          {users.length > 0 ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginHorizontal: 14,
                marginTop: 10,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#2e2c2a",
                backgroundColor: "#0a0a0c",
              }}
            >
              <Search size={14} color="#9e9890" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={`Search ${mode}...`}
                placeholderTextColor="#78736c"
                style={{ flex: 1, fontSize: 13.5, color: "#f5f0e6" }}
              />
            </View>
          ) : null}

          {isLoading ? (
            <View style={{ padding: 32, alignItems: "center" }}>
              <ActivityIndicator color="#fa8231" />
            </View>
          ) : filteredUsers.length === 0 ? (
            <View style={{ padding: 32, alignItems: "center" }}>
              <Text style={{ fontSize: 13.5, color: "#9e9890" }}>
                {searchQuery.trim()
                  ? "No users matched your search."
                  : mode === "followers"
                  ? "No followers yet."
                  : "Not following anyone yet."}
              </Text>
            </View>
          ) : (
            <ScrollView style={{ padding: 10 }}>
              {filteredUsers.map((u) => {
                const isSelf = u.id === viewerId;
                const isBusy = busyId === u.id;
                const handleBlock = async (target: FollowUserRow) => {
    if (!viewerId || busyId) return;
    const confirmed =
      Platform.OS === "web"
        ? window.confirm(
            `Block @${target.username}? You and @${target.username} won't see each other's posts, comments, videos, or messages.`
          )
        : true;
    if (!confirmed) return;

    setBusyId(target.id);
    try {
      await blockUser(viewerId, target.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["follow-list"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["pilot-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["blocked-users"] }),
      ]);
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = searchQuery.trim()
    ? users.filter((u) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          u.username.toLowerCase().includes(q) ||
          u.display_name.toLowerCase().includes(q)
        );
      })
    : users;

  return (
                  <View
                    key={u.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      paddingHorizontal: 8,
                      paddingVertical: 10,
                      borderBottomWidth: 1,
                      borderBottomColor: "#1d1b19",
                    }}
                  >
                    <Pressable
                      onPress={() => {
                        onClose();
                        router.push({
                          pathname: "/profile/[username]",
                          params: { username: u.username },
                        });
                      }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}
                    >
                      <Avatar size="sm" src={u.avatar_url} fallback={u.display_name} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "700", color: "#f5f0e6" }}>
                          {u.display_name}
                        </Text>
                        <Text numberOfLines={1} style={{ fontSize: 12, color: "#9e9890" }}>
                          @{u.username}
                        </Text>
                      </View>
                    </Pressable>

                    {!isSelf && viewerId ? (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Pressable
                          onPress={() => void handleToggleFollow(u)}
                          disabled={isBusy}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: u.is_following ? "#1f1f22" : "#fa8231",
                            borderWidth: u.is_following ? 1 : 0,
                            borderColor: "#3a3632",
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              color: u.is_following ? "#f5f0e6" : "#000000",
                            }}
                          >
                            {isBusy
                              ? "..."
                              : u.is_following
                              ? "Following"
                              : u.follows_me
                              ? "Follow back"
                              : "Follow"}
                          </Text>
                        </Pressable>

                        {isOwnProfile && mode === "followers" ? (
                          <Pressable
                            onPress={() => void handleRemoveFollower(u)}
                            disabled={isBusy}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: "#3a3632",
                              backgroundColor: "#181616",
                            }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#fca5a5" }}>
                              Remove
                            </Text>
                          </Pressable>
                        ) : null}

                        <Pressable
                          onPress={() => void handleBlock(u)}
                          disabled={isBusy}
                          accessibilityLabel={`Block @${u.username}`}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: "#3a2525",
                            backgroundColor: "#1c1313",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Ban size={13} color="#fca5a5" />
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
