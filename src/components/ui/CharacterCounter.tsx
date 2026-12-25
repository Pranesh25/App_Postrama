import React from "react";
import { Text } from "react-native";
import { cn } from "@/lib/utils";

interface CharacterCounterProps {
  current: number;
  max: number;
  showWarningAt?: number;
  className?: string;
}

/**
 * Ported 1-to-1 from twttr-clone-central/src/components/ui/CharacterCounter.tsx.
 */
export function CharacterCounter({
  current,
  max,
  showWarningAt = 90,
  className,
}: CharacterCounterProps) {
  const isUnlimited = max === Infinity;
  const percentage = isUnlimited ? 0 : (current / max) * 100;
  const remaining = isUnlimited ? Infinity : max - current;

  const colorClass = isUnlimited
    ? "text-muted-foreground dark:text-muted-foreground-dark"
    : percentage >= 100
      ? "text-destructive font-semibold"
      : percentage >= showWarningAt
        ? "text-amber-500"
        : "text-muted-foreground dark:text-muted-foreground-dark";

  if (isUnlimited) {
    return (
      <Text className={cn("text-xs", colorClass, className)}>
        {current.toLocaleString()} characters
      </Text>
    );
  }

  return (
    <Text className={cn("text-xs", colorClass, className)}>
      {current.toLocaleString()} / {max.toLocaleString()}
      {percentage >= 100 ? ` (${Math.abs(remaining)} over limit)` : ""}
    </Text>
  );
}
