import React from "react";
import { Image, Text, View } from "react-native";
import { cn } from "@/lib/utils";

interface AvatarProps {
  src?: string | null;
  fallback?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  sizePx?: number;
  className?: string;
}

const SIZE_PX: Record<NonNullable<AvatarProps["size"]>, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 48,
};

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "h-6 w-6",
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

const TEXT_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "text-[10px]",
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

export function Avatar({ src, fallback, size = "md", sizePx, className }: AvatarProps) {
  const initial = (fallback?.trim()?.[0] || "P").toUpperCase();
  const px = sizePx ?? SIZE_PX[size];

  if (src) {
    return (
      <Image
        source={{ uri: src }}
        style={{ width: px, height: px, borderRadius: px / 2 }}
        className={cn("rounded-full bg-muted dark:bg-muted-dark", className)}
        resizeMode="cover"
      />
    );
  }

  return (
    <View
      style={{ width: px, height: px, borderRadius: px / 2 }}
      className={cn(
        "items-center justify-center rounded-full bg-primary/15 border border-primary/30",
        SIZE_CLASSES[size],
        className
      )}
    >
      <Text className={cn("font-semibold text-primary", TEXT_CLASSES[size])}>
        {initial}
      </Text>
    </View>
  );
}
