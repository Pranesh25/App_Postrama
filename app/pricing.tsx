import React from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { ArrowLeft, Check, Crown, ExternalLink } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { getAppUrl } from "@/lib/utils/appUrl";
import {
  TIER_LIMITS,
  formatLimit,
  getTierDisplayName,
  type SubscriptionTier,
} from "@/lib/utils/tierLimits";
import { cn } from "@/lib/utils";

const TIERS: SubscriptionTier[] = ["free", "creator", "pro", "star"];

/**
 * Phase 5 — Mobile Pricing plans reusing TIER_LIMITS directly from tierLimits.ts.
 * Opens hosted checkout in the in-app/system browser (zero native Stripe SDK).
 */
export default function PricingScreen() {
  const openWebCheckout = (tier: SubscriptionTier) => {
    const url = `${getAppUrl()}/pricing?plan=${tier}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/shop")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <Crown size={18} color="#c8a34b" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Creator Plans
        </Text>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3.5">
        <Text className="text-xs leading-5 text-muted-foreground dark:text-muted-foreground-dark">
          Transparent Postrama plans shared with the web app. Upgrades open in
          your secure browser checkout.
        </Text>

        {TIERS.map((tier) => {
          const limits = TIER_LIMITS[tier];
          const featured = tier === "pro";
          return (
            <View
              key={tier}
              className={cn(
                "rounded-2xl border p-4 gap-3",
                featured
                  ? "border-featured-border bg-featured-bg"
                  : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
              )}
            >
              <View className="flex-row items-baseline justify-between">
                <Text
                  className={cn(
                    "text-lg font-bold",
                    featured
                      ? "text-featured-gold"
                      : "text-foreground dark:text-foreground-dark"
                  )}
                >
                  {getTierDisplayName(tier)}
                </Text>
                <Text
                  className={cn(
                    "text-xl font-bold",
                    featured
                      ? "text-featured-fg"
                      : "text-foreground dark:text-foreground-dark"
                  )}
                >
                  {limits.priceCurrency}
                  {limits.priceMonthly}
                  <Text className="text-xs font-normal text-muted-foreground">
                    /mo
                  </Text>
                </Text>
              </View>

              <View className="gap-1.5">
                {[
                  `${formatLimit(limits.maxTextLength, " chars")} per post`,
                  `${formatLimit(limits.maxPostsPerDay)} posts / day`,
                  `${limits.maxVideoResolution} max video resolution`,
                  limits.canLockPosts
                    ? `Keep ${100 - limits.platformCommission}% of paid unlocks`
                    : "Community reading & posting",
                ].map((line) => (
                  <View key={line} className="flex-row items-center gap-2">
                    <Check
                      size={14}
                      color={featured ? "#c8a34b" : "#fa8231"}
                    />
                    <Text
                      className={cn(
                        "text-xs",
                        featured
                          ? "text-featured-fg"
                          : "text-foreground dark:text-foreground-dark"
                      )}
                    >
                      {line}
                    </Text>
                  </View>
                ))}
              </View>

              {tier !== "free" && (
                <Button
                  size="sm"
                  onPress={() => openWebCheckout(tier)}
                  className={featured ? "bg-featured-gold" : "bg-primary"}
                >
                  <ExternalLink
                    size={14}
                    color={featured ? "#000000" : "#ffffff"}
                  />
                  <Text
                    className={cn(
                      "text-xs font-bold",
                      featured ? "text-black" : "text-white"
                    )}
                  >
                    Choose {getTierDisplayName(tier)} on Web
                  </Text>
                </Button>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
