import React from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Flame,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import {
  fetchUserAchievements,
  type AchievementItem,
} from "@/lib/data/contentRepository";
import { useAuth } from "@/providers/AuthProvider";
import { cn } from "@/lib/utils";

function renderIcon(icon: AchievementItem["icon"], unlocked: boolean) {
  const color = unlocked ? "#c8a34b" : "#64748b";
  switch (icon) {
    case "flame":
      return <Flame size={20} color={color} />;
    case "award":
      return <Award size={20} color={color} />;
    case "message":
      return <MessageCircle size={20} color={color} />;
    case "users":
      return <Users size={20} color={color} />;
    case "book":
      return <BookOpen size={20} color={color} />;
    default:
      return <Sparkles size={20} color={color} />;
  }
}

export default function AchievementsScreen() {
  const { user, isAuthenticated } = useAuth();
  const { data: achievements = [], isLoading, error } = useQuery({
    queryKey: ["achievements", user?.id],
    queryFn: () => fetchUserAchievements(user?.id ?? null),
    enabled: Boolean(user?.id),
  });

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/search")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Award size={18} color="#c8a34b" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Achievements
        </Text>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
        {!isAuthenticated ? (
          <View className="items-center py-12 gap-3">
            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
              Sign in to track your live badges and progress.
            </Text>
            <Button size="sm" onPress={() => router.push("/auth")}>
              Sign In
            </Button>
          </View>
        ) : isLoading ? (
          <ActivityIndicator color="#fa8231" className="py-12" />
        ) : error ? (
          <Text className="py-12 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load achievements."}
          </Text>
        ) : (
          <>
            <View className="rounded-2xl border border-featured-border bg-featured-bg p-4">
              <Text className="text-xs font-semibold uppercase tracking-wider text-featured-gold">
                Badge Progress
              </Text>
              <Text className="mt-1 text-2xl font-bold text-featured-fg">
                {unlockedCount} / {achievements.length} Unlocked
              </Text>
            </View>

            {achievements.map((ach) => {
              const pct = Math.min(100, Math.round((ach.progress / ach.target) * 100));
              return (
                <View
                  key={ach.id}
                  className={cn(
                    "rounded-2xl border p-4 gap-2",
                    ach.unlocked
                      ? "border-featured-border bg-featured-bg"
                      : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
                  )}
                >
                  <View className="flex-row items-center gap-3">
                    <View
                      className={cn(
                        "h-10 w-10 items-center justify-center rounded-full",
                        ach.unlocked ? "bg-featured-gold/20" : "bg-muted dark:bg-muted-dark"
                      )}
                    >
                      {renderIcon(ach.icon, ach.unlocked)}
                    </View>
                    <View className="flex-1">
                      <Text
                        className={cn(
                          "text-sm font-bold",
                          ach.unlocked
                            ? "text-featured-fg"
                            : "text-foreground dark:text-foreground-dark"
                        )}
                      >
                        {ach.title}
                      </Text>
                      <Text
                        className={cn(
                          "text-xs",
                          ach.unlocked
                            ? "text-[#a8a29e]"
                            : "text-muted-foreground dark:text-muted-foreground-dark"
                        )}
                      >
                        {ach.description}
                      </Text>
                    </View>
                    <Text
                      className={cn(
                        "text-xs font-semibold",
                        ach.unlocked ? "text-featured-gold" : "text-muted-foreground"
                      )}
                    >
                      {ach.progress}/{ach.target}
                    </Text>
                  </View>

                  <View className="h-1.5 w-full overflow-hidden rounded-full bg-muted dark:bg-[#262626]">
                    <View
                      className={cn(
                        "h-full",
                        ach.unlocked ? "bg-featured-gold" : "bg-primary"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
