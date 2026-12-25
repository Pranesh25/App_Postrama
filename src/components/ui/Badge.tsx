import React from "react";
import { Text, View } from "react-native";
import { BadgeCheck, Flame, Sparkles } from "lucide-react-native";
import { cn } from "@/lib/utils";

export function TrendingBadge({ className }: { className?: string }) {
  return (
    <View
      className={cn(
        "flex-row items-center gap-1 rounded-full bg-primary px-2 py-0.5",
        className
      )}
    >
      <Flame size={11} color="#ffffff" fill="#ffffff" />
      <Text className="text-[10px] font-semibold text-white">Trending</Text>
    </View>
  );
}

export function EarlyAdopterBadge({ className }: { className?: string }) {
  return (
    <View
      className={cn(
        "flex-row items-center gap-0.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5",
        className
      )}
    >
      <Sparkles size={10} color="#f59e0b" />
    </View>
  );
}

export function VerifiedTick({ size = 14 }: { size?: number }) {
  return <BadgeCheck size={size} color="#fa8231" />;
}
