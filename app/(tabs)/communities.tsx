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
import {
  Globe,
  Lock,
  Plus,
  Search as SearchIcon,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react-native";
import { Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import {
  createCommunity,
  listCommunities,
  toggleCommunityMembership,
} from "@/lib/data/communityRepository";
import { useAuth } from "@/providers/AuthProvider";
import { cn } from "@/lib/utils";

/**
 * Phase 4 — Mobile refactor of twttr-clone-central/src/pages/Communities.tsx.
 */
export default function CommunitiesScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const viewerId = user?.id ?? null;

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "mine">("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newVisibility, setNewVisibility] = useState<"public" | "private">("public");
  const [creating, setCreating] = useState(false);

  const { data: communities = [], isLoading } = useQuery({
    queryKey: ["communities", viewerId],
    queryFn: () => listCommunities(viewerId),
  });

  const filtered = communities.filter((c) => {
    const matchesSearch =
      !query.trim() ||
      (c.name ?? "").toLowerCase().includes(query.trim().toLowerCase()) ||
      (c.description ?? "").toLowerCase().includes(query.trim().toLowerCase());
    const matchesTab = filter === "all" || Boolean(c.is_member);
    return matchesSearch && matchesTab;
  });

  const handleJoinToggle = async (
    communityId: string,
    isMember: boolean
  ) => {
    if (!viewerId || !isAuthenticated) {
      router.push({ pathname: "/auth", params: { next: "/(tabs)/communities" } });
      return;
    }
    await toggleCommunityMembership(
      communityId,
      viewerId,
      isMember,
      user?.profile ?? null
    );
    await queryClient.invalidateQueries({ queryKey: ["communities"] });
    await queryClient.invalidateQueries({ queryKey: ["community-detail", communityId] });
    await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
  };

  const handleCreate = async () => {
    if (!viewerId || !isAuthenticated) {
      setCreateOpen(false);
      router.push("/auth");
      return;
    }
    if (!newName.trim()) {
      Alert.alert("Name required", "Enter a community name.");
      return;
    }
    setCreating(true);
    try {
      const created = await createCommunity({
        name: newName,
        description: newDesc,
        visibility: newVisibility,
        creatorId: viewerId,
        creatorProfile: user?.profile ?? null,
      });
      setNewName("");
      setNewDesc("");
      setNewVisibility("public");
      setCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["communities"] });
      router.push({
        pathname: "/community/[communityId]",
        params: { communityId: created.slug || created.id },
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      {/* Header */}
      <View className="border-b border-border dark:border-border-dark px-4 py-3 gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
            Communities
          </Text>
          <Button size="sm" onPress={() => setCreateOpen(true)}>
            <Plus size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-white">Create</Text>
          </Button>
        </View>

        <View className="flex-row items-center gap-2 rounded-xl border border-border dark:border-border-dark bg-secondary/50 dark:bg-secondary-dark px-3 py-2">
          <SearchIcon size={16} color="#94a3b8" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search communities..."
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

      {/* Filter Pills */}
      <View className="flex-row gap-2 border-b border-border dark:border-border-dark px-4 py-2.5">
        {(
          [
            { id: "all", label: "Discover" },
            { id: "mine", label: "Joined" },
          ] as const
        ).map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setFilter(t.id)}
            className={cn(
              "rounded-full border px-3.5 py-1.5",
              filter === t.id
                ? "border-primary bg-primary"
                : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
            )}
          >
            <Text
              className={cn(
                "text-xs font-semibold",
                filter === t.id
                  ? "text-white"
                  : "text-foreground dark:text-foreground-dark"
              )}
            >
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
        {/* Official by Postrama (matches old_web CommunitiesSections.tsx) */}
        <View className="gap-2.5 pb-1">
          <View className="flex-row items-center gap-2">
            <Sparkles size={15} color="#fa8231" />
            <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
              Official by Postrama
            </Text>
          </View>

          <Pressable
            onPress={() => router.push("/compete")}
            className="rounded-2xl border border-featured-border bg-featured-bg p-4 flex-row items-center gap-3 active:opacity-85"
          >
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary/20">
              <Trophy size={20} color="#fa8231" />
            </View>
            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-1.5">
                <Text className="text-sm font-bold text-featured-fg">
                  Compete
                </Text>
                <View className="rounded-full bg-primary/20 px-2 py-0.5">
                  <Text className="text-[10px] font-bold text-primary">
                    Official
                  </Text>
                </View>
              </View>
              <Text
                className="text-xs"
                style={{ color: "#b8b2a8" }}
              >
                Original posts & community competitions
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/community/postrama")}
            className="rounded-2xl border border-primary/40 bg-primary/10 p-4 flex-row items-center gap-3 active:opacity-85"
          >
            <Image
              source={require("../../assets/postrama-logo.png")}
              style={{ width: 44, height: 44, borderRadius: 22 }}
              resizeMode="contain"
            />
            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-1.5">
                <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                  Postrama Official
                </Text>
                <View className="rounded-full bg-primary/15 px-2 py-0.5">
                  <Text className="text-[10px] font-bold text-primary">
                    Official
                  </Text>
                </View>
              </View>
              <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                Platform updates, new features & announcements
              </Text>
            </View>
          </Pressable>
        </View>

        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-10" />
        ) : filtered.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            No communities found.
          </Text>
        ) : (
          filtered.map((comm) => {
            const isPrivate = comm.visibility === "private";
            return (
              <Pressable
                key={comm.id}
                onPress={() =>
                  router.push({
                    pathname: "/community/[communityId]",
                    params: { communityId: comm.slug || comm.id },
                  })
                }
                className={cn(
                  "rounded-2xl border p-4 gap-2.5 active:opacity-85",
                  isPrivate
                    ? "border-featured-border bg-featured-bg"
                    : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
                )}
              >
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1">
                    <View className="flex-row items-center gap-1.5">
                      {isPrivate ? (
                        <Lock size={14} color="#c8a34b" />
                      ) : (
                        <Globe size={14} color="#fa8231" />
                      )}
                      <Text
                        className={cn(
                          "text-base font-bold",
                          isPrivate
                            ? "text-featured-fg"
                            : "text-foreground dark:text-foreground-dark"
                        )}
                      >
                        {comm.name}
                      </Text>
                    </View>
                    <Text
                      className={cn(
                        "mt-1 text-xs leading-4",
                        isPrivate
                          ? "text-[#a8a29e]"
                          : "text-muted-foreground dark:text-muted-foreground-dark"
                      )}
                    >
                      {comm.description}
                    </Text>
                  </View>

                  <Button
                    variant={comm.is_member ? "outline" : "default"}
                    size="sm"
                    onPress={() =>
                      handleJoinToggle(comm.id, Boolean(comm.is_member))
                    }
                  >
                    <Text
                      className={cn(
                        "text-xs font-semibold",
                        comm.is_member
                          ? isPrivate
                            ? "text-featured-gold"
                            : "text-foreground dark:text-foreground-dark"
                          : "text-white"
                      )}
                    >
                      {comm.is_member ? "Joined" : "Join"}
                    </Text>
                  </Button>
                </View>

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-1.5">
                    <Users
                      size={12}
                      color={isPrivate ? "#c8a34b" : "#64748b"}
                    />
                    <Text
                      className={cn(
                        "text-xs",
                        isPrivate
                          ? "text-featured-gold"
                          : "text-muted-foreground dark:text-muted-foreground-dark"
                      )}
                    >
                      {comm.member_count ?? 0}{" "}
                      {(comm.member_count ?? 0) === 1 ? "member" : "members"}
                    </Text>
                  </View>

                  <Text
                    className={cn(
                      "text-[10px] font-semibold uppercase tracking-wider",
                      isPrivate ? "text-featured-gold" : "text-primary"
                    )}
                  >
                    {isPrivate ? "Private · Title previews" : "Public"}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Create Community Modal */}
      <Modal
        visible={createOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/75 px-6">
          <View className="w-full max-w-sm rounded-2xl border border-border dark:border-border-dark bg-background dark:bg-card-dark p-5 gap-3.5">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                Create Community
              </Text>
              <Pressable onPress={() => setCreateOpen(false)}>
                <X size={18} color="#94a3b8" />
              </Pressable>
            </View>

            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Community name"
              placeholderTextColor="#94a3b8"
              className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-background-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
            />
            <TextInput
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Short description..."
              placeholderTextColor="#94a3b8"
              multiline
              className="min-h-[70px] rounded-xl border border-border dark:border-border-dark bg-card dark:bg-background-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
            />

            <View className="flex-row gap-2">
              {(["public", "private"] as const).map((vis) => (
                <Pressable
                  key={vis}
                  onPress={() => setNewVisibility(vis)}
                  className={cn(
                    "flex-1 items-center rounded-xl border py-2",
                    newVisibility === vis
                      ? "border-primary bg-primary/15"
                      : "border-border dark:border-border-dark"
                  )}
                >
                  <Text
                    className={cn(
                      "text-xs font-semibold capitalize",
                      newVisibility === vis
                        ? "text-primary"
                        : "text-foreground dark:text-foreground-dark"
                    )}
                  >
                    {vis}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Button onPress={handleCreate} loading={creating}>
              Create Space
            </Button>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
