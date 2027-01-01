import React, { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban } from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { listBlockedUsers, unblockUser } from "@/lib/data/blockRepository";

export function BlockedUsersSection({ currentUserId }: { currentUserId: string }) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data: blocked = [], isLoading } = useQuery({
    queryKey: ["blocked-users", currentUserId],
    queryFn: () => listBlockedUsers(currentUserId),
    enabled: Boolean(currentUserId),
  });

  const handleUnblock = async (blockedId: string) => {
    if (!currentUserId || busyId) return;
    setBusyId(blockedId);
    try {
      await unblockUser(currentUserId, blockedId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["blocked-users", currentUserId] }),
        queryClient.invalidateQueries({ queryKey: ["profile-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["pilot-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["follow-list"] }),
      ]);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View
      style={{
        marginTop: 14,
        borderRadius: 16,
        borderWidth: 1.2,
        borderColor: "#2e2c2a",
        backgroundColor: "#0a0a0c",
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Ban size={15} color="#fca5a5" />
        <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
          Blocked Users ({blocked.length})
        </Text>
      </View>
      <Text style={{ fontSize: 12, color: "#9e9890" }}>
        Blocked users cannot see your posts, comments, videos, or send you messages — and you won&apos;t see theirs.
      </Text>

      {isLoading ? (
        <ActivityIndicator color="#fa8231" style={{ paddingVertical: 12 }} />
      ) : blocked.length === 0 ? (
        <Text style={{ fontSize: 12.5, color: "#78736c", paddingVertical: 8 }}>
          You haven&apos;t blocked anyone.
        </Text>
      ) : (
        <View style={{ gap: 8 }}>
          {blocked.map((u) => (
            <View
              key={u.block_id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingVertical: 6,
                borderTopWidth: 1,
                borderTopColor: "#1d1b19",
              }}
            >
              <Avatar size="xs" src={u.avatar_url} fallback={u.display_name} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#f5f0e6" }}>
                  {u.display_name}
                </Text>
                <Text style={{ fontSize: 11.5, color: "#9e9890" }}>@{u.username}</Text>
              </View>
              <Pressable
                onPress={() => void handleUnblock(u.user_id)}
                disabled={busyId === u.user_id}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#3a3632",
                  backgroundColor: "#1b1b1e",
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#fa8231" }}>
                  {busyId === u.user_id ? "..." : "Unblock"}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
