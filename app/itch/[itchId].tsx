import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  MessageSquare,
  Send,
  Star,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import {
  addItchFix,
  fetchItchDetail,
  toggleAcceptItchFix,
} from "@/lib/data/batch2Repository";
import { useAuth } from "@/providers/AuthProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { cn } from "@/lib/utils";

export default function ItchDetailScreen() {
  const { itchId } = useLocalSearchParams<{ itchId: string }>();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [fixText, setFixText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["itch-detail", itchId],
    queryFn: () => fetchItchDetail(itchId ?? ""),
    enabled: Boolean(itchId),
  });

  const itch = data?.itch ?? null;
  const fixes = data?.fixes ?? [];
  const isOwner = Boolean(user?.id && itch && user.id === itch.user_id);

  const handleAddFix = async () => {
    if (!isAuthenticated || !user?.id) {
      router.push({ pathname: "/auth", params: { next: `/itch/${itchId}` } });
      return;
    }
    if (!fixText.trim() || !itchId) return;
    setSubmitting(true);
    try {
      await addItchFix({ itchId, userId: user.id, content: fixText });
      setFixText("");
      await queryClient.invalidateQueries({ queryKey: ["itch-detail", itchId] });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async (fixId: string, current: boolean) => {
    if (!isOwner) return;
    await toggleAcceptItchFix(fixId, !current);
    await queryClient.invalidateQueries({ queryKey: ["itch-detail", itchId] });
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/itch")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
          Back to The Itch
        </Text>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4 max-w-2xl self-center w-full">
        {isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-16" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load itch."}
          </Text>
        ) : !itch ? (
          <Text className="py-12 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
            This itch could not be found.
          </Text>
        ) : (
          <>
            <View className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-5 gap-3">
              <View className="flex-row flex-wrap items-center gap-2">
                {itch.is_featured ? (
                  <View className="flex-row items-center gap-1 rounded-full border border-primary/50 bg-primary/10 px-2.5 py-0.5">
                    <Star size={11} color="#fa8231" />
                    <Text className="text-[11px] font-semibold text-primary">
                      Featured
                    </Text>
                  </View>
                ) : null}
                <View className="rounded-full bg-primary/15 px-2.5 py-0.5">
                  <Text className="text-[11px] font-semibold text-primary">
                    {itch.category}
                  </Text>
                </View>
              </View>

              <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                {itch.title}
              </Text>

              <View className="flex-row flex-wrap items-center gap-2">
                <Avatar
                  size="xs"
                  src={itch.is_anonymous ? null : itch.author?.avatar_url}
                  fallback={itch.is_anonymous ? "?" : (itch.author?.display_name ?? "M")}
                />
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  {itch.is_anonymous ? "Anonymous" : `@${itch.author?.username ?? "member"}`}
                </Text>
                <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                  · {formatRelativeTime(itch.created_at)}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Eye size={12} color="#94a3b8" />
                  <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                    {itch.view_count}
                  </Text>
                </View>
              </View>

              {itch.description ? (
                <Text className="text-sm leading-6 text-foreground/85 dark:text-foreground-dark/85">
                  {itch.description}
                </Text>
              ) : null}
            </View>

            <View className="flex-row items-center gap-2 pt-1">
              <MessageSquare size={16} color="#fa8231" />
              <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
                {fixes.length} {fixes.length === 1 ? "Fix" : "Fixes"}
              </Text>
            </View>

            {fixes.length === 0 ? (
              <Text className="py-6 text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                No fixes yet. Share the first solution below!
              </Text>
            ) : (
              fixes.map((fix) => (
                <View
                  key={fix.id}
                  className={cn(
                    "rounded-2xl border bg-card dark:bg-card-dark p-4 gap-2",
                    fix.is_accepted
                      ? "border-emerald-500/60"
                      : "border-border dark:border-border-dark"
                  )}
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                      <Avatar
                        size="xs"
                        src={fix.author.avatar_url}
                        fallback={fix.author.display_name}
                      />
                      <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">
                        @{fix.author.username}
                      </Text>
                      <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                        · {formatRelativeTime(fix.created_at)}
                      </Text>
                    </View>

                    {fix.is_accepted ? (
                      <View className="flex-row items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5">
                        <CheckCircle2 size={11} color="#10b981" />
                        <Text className="text-[10px] font-semibold text-emerald-500">
                          Accepted
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text className="text-sm leading-5 text-foreground dark:text-foreground-dark">
                    {fix.content}
                  </Text>

                  {isOwner ? (
                    <Pressable
                      onPress={() => handleAccept(fix.id, fix.is_accepted)}
                      className="self-start pt-1"
                    >
                      <Text className="text-xs font-semibold text-primary">
                        {fix.is_accepted ? "Unmark accepted" : "Mark as accepted fix"}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ))
            )}

            <View className="rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-3">
              <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                Have a solution?
              </Text>
              <TextInput
                value={fixText}
                onChangeText={setFixText}
                placeholder="Share your fix or approach..."
                placeholderTextColor="#78716c"
                multiline
                textAlignVertical="top"
                className="min-h-[96px] rounded-xl border border-border dark:border-border-dark bg-background dark:bg-background-dark p-3 text-sm text-foreground dark:text-foreground-dark"
              />
              <Pressable
                disabled={submitting || !fixText.trim()}
                onPress={handleAddFix}
                className={cn(
                  "flex-row items-center justify-center gap-2 rounded-full bg-primary py-2.5",
                  (submitting || !fixText.trim()) && "opacity-60"
                )}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Send size={14} color="#ffffff" />
                )}
                <Text className="text-xs font-bold text-white">Post Fix</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
