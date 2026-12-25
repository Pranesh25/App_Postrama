import React, { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { voteOnPoll } from "@/lib/data/postRepository";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface PollProps {
  postId: string;
  options: string[];
  votes: Record<string, string[]>;
  currentUserId: string;
}

/**
 * Ported 1-to-1 from twttr-clone-central/src/components/feed/Poll.tsx.
 */
export function Poll({ postId, options, votes, currentUserId }: PollProps) {
  const queryClient = useQueryClient();
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasVoted = Object.values(votes).some((voters) =>
    voters.includes(currentUserId)
  );
  const totalVotes = Object.values(votes).reduce(
    (sum, voters) => sum + voters.length,
    0
  );

  const handleVote = async () => {
    if (selectedOption === null || !currentUserId) return;
    setSubmitting(true);
    try {
      await voteOnPoll(postId, votes, selectedOption, currentUserId);
      await queryClient.invalidateQueries({ queryKey: ["post", postId] });
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not record vote";
      Alert.alert("Vote failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="mt-3 gap-2">
      {options.map((option, index) => {
        const optionVotes = votes[String(index)]?.length ?? 0;
        const percentage = totalVotes > 0 ? (optionVotes / totalVotes) * 100 : 0;
        const isMyVote = votes[String(index)]?.includes(currentUserId);
        const isSelected = selectedOption === index;

        if (!hasVoted) {
          return (
            <Pressable
              key={`${postId}-opt-${index}`}
              onPress={() => setSelectedOption(index)}
              className={cn(
                "w-full rounded-xl border px-3.5 py-3 active:opacity-80",
                isSelected
                  ? "border-primary bg-primary/15"
                  : "border-border dark:border-border-dark bg-background dark:bg-card-dark"
              )}
            >
              <Text
                className={cn(
                  "text-sm",
                  isSelected
                    ? "font-semibold text-primary"
                    : "text-foreground dark:text-foreground-dark"
                )}
              >
                {option}
              </Text>
            </Pressable>
          );
        }

        return (
          <View
            key={`${postId}-opt-${index}`}
            className="overflow-hidden rounded-xl border border-border dark:border-border-dark bg-background dark:bg-card-dark"
          >
            <View className="flex-row items-center justify-between px-3.5 py-3">
              <Text
                className={cn(
                  "flex-1 pr-3 text-sm text-foreground dark:text-foreground-dark",
                  isMyVote ? "font-semibold" : "font-normal"
                )}
              >
                {option}
              </Text>
              <Text className="text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                {percentage.toFixed(0)}%
              </Text>
            </View>
            <View className="h-1.5 w-full bg-muted dark:bg-muted-dark">
              <View
                className={cn("h-full", isMyVote ? "bg-primary" : "bg-primary/40")}
                style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
              />
            </View>
          </View>
        );
      })}

      {!hasVoted && selectedOption !== null && (
        <Button onPress={handleVote} loading={submitting} className="mt-1">
          Vote
        </Button>
      )}

      {hasVoted && (
        <Text className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground-dark">
          {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
        </Text>
      )}
    </View>
  );
}
