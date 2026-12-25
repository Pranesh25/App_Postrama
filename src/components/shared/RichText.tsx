import React from "react";
import { Linking, Text } from "react-native";
import { tokenize } from "@/lib/utils/textParser";
import { cn } from "@/lib/utils";

interface RichTextProps {
  text: string;
  className?: string;
  onHashtagPress?: (tag: string) => void;
  onMentionPress?: (username: string) => void;
}

/**
 * React Native replacement for src/components/shared/RichText.tsx.
 * Uses pure textParser.tokenize() — renders tappable #hashtags, @mentions, and URLs.
 */
export function RichText({
  text,
  className,
  onHashtagPress,
  onMentionPress,
}: RichTextProps) {
  const tokens = tokenize(text);

  return (
    <Text
      className={cn(
        "text-[15px] leading-[22px] text-foreground dark:text-foreground-dark",
        className
      )}
    >
      {tokens.map((tok, i) => {
        if (tok.type === "hashtag") {
          return (
            <Text
              key={`ht-${i}`}
              className="text-primary font-medium"
              onPress={() => onHashtagPress?.(tok.value)}
            >
              {tok.raw}
            </Text>
          );
        }
        if (tok.type === "mention") {
          return (
            <Text
              key={`mt-${i}`}
              className="text-primary font-medium"
              onPress={() => onMentionPress?.(tok.value)}
            >
              {tok.raw}
            </Text>
          );
        }
        if (tok.type === "url") {
          return (
            <Text
              key={`url-${i}`}
              className="text-primary underline"
              onPress={() => {
                Linking.openURL(tok.value).catch(() => {});
              }}
            >
              {tok.raw}
            </Text>
          );
        }
        return <Text key={`tx-${i}`}>{tok.raw}</Text>;
      })}
    </Text>
  );
}
