import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Crown, Search, UserX } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import {
  fetchCommunityDetail,
  listCommunityMembers,
  removeCommunityMember,
} from "@/lib/data/communityRepository";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Phase 4 — Mobile refactor of twttr-clone-central/src/pages/CommunityMembers.tsx.
 */
export default function CommunityMembersScreen() {
  const { communityId } = useLocalSearchParams<{ communityId: string }>();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [query, setQuery] = useState("");

  const { data: detail } = useQuery({
    queryKey: ["community-detail", communityId, user?.id],
    queryFn: () => fetchCommunityDetail(communityId || "", user?.id ?? null),
    enabled: Boolean(communityId),
  });

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["community-members", communityId, query],
    queryFn: () => listCommunityMembers(communityId || "", query),
    enabled: Boolean(communityId),
  });

  const comm = detail?.community;
  const isCreator = Boolean(comm && user?.id && comm.created_by === user.id);

  const handleRemove = (memberUserId: string, username: string) => {
    Alert.alert("Remove member?", `Remove @${username} from this community?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeCommunityMember(communityId || "", memberUserId);
          await queryClient.invalidateQueries({
            queryKey: ["community-members", communityId],
          });
          await queryClient.invalidateQueries({
            queryKey: ["community-detail", communityId],
          });
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="border-b border-border dark:border-border-dark px-4 py-3 gap-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)/communities")
            }
            className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          >
            <ArrowLeft size={20} color="#fa8231" />
          </Pressable>
          <View>
            <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
              Members
            </Text>
            <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
              {comm?.name || "Community"} · {members.length}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2 rounded-xl border border-border dark:border-border-dark bg-secondary/50 dark:bg-secondary-dark px-3 py-2">
          <Search size={15} color="#94a3b8" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Filter members..."
            placeholderTextColor="#94a3b8"
            className="flex-1 text-sm text-foreground dark:text-foreground-dark"
          />
        </View>
      </View>

      <ScrollView className="flex-1">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-10" />
        ) : members.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No matching members.
          </Text>
        ) : (
          members.map((m) => {
            const memberIsCreator = comm?.created_by === m.user_id || m.role === "creator";
            return (
              <Pressable
                key={m.id}
                onPress={() =>
                  router.push({
                    pathname: "/profile/[username]",
                    params: { username: m.profile.username },
                  })
                }
                className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3.5 active:opacity-80"
              >
                <Avatar src={m.profile.avatar_url} fallback={m.profile.display_name} />
                <View className="flex-1">
                  <View className="flex-row items-center gap-1.5">
                    <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                      {m.profile.display_name}
                    </Text>
                    {memberIsCreator ? (
                      <View className="flex-row items-center gap-1 rounded-full bg-featured-gold/20 px-2 py-0.5">
                        <Crown size={10} color="#c8a34b" />
                        <Text className="text-[10px] font-semibold text-featured-gold">
                          Creator
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                    @{m.profile.username}
                  </Text>
                </View>

                {isCreator && !memberIsCreator ? (
                  <Pressable
                    onPress={() => handleRemove(m.user_id, m.profile.username)}
                    className="h-8 w-8 items-center justify-center rounded-full active:bg-destructive/15"
                  >
                    <UserX size={16} color="#ef4444" />
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
