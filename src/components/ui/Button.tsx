import React from "react";
import { ActivityIndicator, Pressable, Text, type PressableProps } from "react-native";
import { cn } from "@/lib/utils";

type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive";
type ButtonSize = "sm" | "md" | "icon";

interface ButtonProps extends PressableProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  className?: string;
  textClassName?: string;
  children: React.ReactNode;
}

const VARIANT_BOX: Record<ButtonVariant, string> = {
  default: "bg-primary",
  secondary: "bg-secondary dark:bg-secondary-dark",
  outline: "border border-border dark:border-border-dark bg-transparent",
  ghost: "bg-transparent",
  destructive: "bg-destructive",
};

const VARIANT_TEXT: Record<ButtonVariant, string> = {
  default: "text-white font-semibold",
  secondary: "text-foreground dark:text-foreground-dark font-medium",
  outline: "text-foreground dark:text-foreground-dark font-medium",
  ghost: "text-foreground dark:text-foreground-dark font-medium",
  destructive: "text-white font-semibold",
};

const SIZE_BOX: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 rounded-lg",
  md: "px-4 py-2.5 rounded-xl",
  icon: "h-9 w-9 rounded-full items-center justify-center",
};

export function Button({
  variant = "default",
  size = "md",
  loading = false,
  disabled,
  className,
  textClassName,
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      disabled={isDisabled}
      className={cn(
        "flex-row items-center justify-center gap-2",
        VARIANT_BOX[variant],
        SIZE_BOX[size],
        isDisabled ? "opacity-50" : "active:opacity-80",
        className
      )}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === "default" || variant === "destructive" ? "#ffffff" : "#fa8231"}
        />
      ) : typeof children === "string" ? (
        <Text className={cn("text-sm", VARIANT_TEXT[variant], textClassName)}>
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}
