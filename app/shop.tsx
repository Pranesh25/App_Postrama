import React from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Coins,
  Crown,
  ExternalLink,
  ShoppingBag,
  Sparkles,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { fetchWalletCoins } from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { getAppUrl } from "@/lib/utils/appUrl";

const PACKS = [
  { id: "starter", label: "Starter Pack", coins: 100, price: "₹99" },
  { id: "creator", label: "Boost Pack", coins: 500, price: "₹399" },
  { id: "studio", label: "Studio Pack", coins: 1200, price: "₹899" },
];

export default function ShopScreen() {
  const { user, isAuthenticated } = useAuth();
  const { data: coins, isLoading: coinsLoading } = useQuery({
    queryKey: ["wallet-coins", user?.id],
    queryFn: () => fetchWalletCoins(user?.id ?? null),
    enabled: Boolean(user?.id),
  });

  const openShopOnWeb = (packId?: string) => {
    const base = `${getAppUrl()}/shop`;
    const url = packId ? `${base}?pack=${packId}` : base;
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
            router.canGoBack() ? router.back() : router.replace("/(tabs)/search")
          }
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
        >
          <ArrowLeft size={20} color="#fa8231" />
        </Pressable>
        <ShoppingBag size={18} color="#fa8231" />
        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
          Postrama Shop
        </Text>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-4 gap-3.5">
        {/* Balance Banner */}
        <View className="rounded-2xl border border-featured-border bg-featured-bg p-5 gap-2">
          <View className="flex-row items-center gap-2">
            <Coins size={18} color="#c8a34b" />
            <Text className="text-xs font-semibold uppercase tracking-wider text-featured-gold">
              Wallet Balance
            </Text>
          </View>
          {!isAuthenticated ? (
            <Text className="text-base font-semibold text-featured-fg">
              Sign in to view your credits
            </Text>
          ) : coinsLoading ? (
            <ActivityIndicator color="#c8a34b" className="self-start py-1" />
          ) : (
            <Text className="text-3xl font-bold text-featured-fg">
              {(coins ?? 0).toLocaleString()} credits
            </Text>
          )}
          <Text className="text-xs text-[#a8a29e]">
            Digital purchases open safely in your browser checkout.
          </Text>
        </View>

        {/* Link to Pricing */}
        <Pressable
          onPress={() => router.push("/pricing")}
          className="flex-row items-center justify-between rounded-2xl border border-primary/40 bg-primary/10 p-4 active:opacity-85"
        >
          <View className="flex-row items-center gap-3">
            <Crown size={20} color="#fa8231" />
            <View>
              <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                Creator, Pro & Star Plans
              </Text>
              <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                Higher limits & up to 95% creator revenue share
              </Text>
            </View>
          </View>
          <Sparkles size={16} color="#fa8231" />
        </Pressable>

        {/* Credit Packs */}
        <Text className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground-dark">
          Credit Packs (Hosted Checkout)
        </Text>

        {PACKS.map((pack) => (
          <View
            key={pack.id}
            className="flex-row items-center justify-between rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4"
          >
            <View>
              <Text className="text-sm font-bold text-foreground dark:text-foreground-dark">
                {pack.label}
              </Text>
              <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                {pack.coins.toLocaleString()} credits
              </Text>
            </View>
            <Button size="sm" onPress={() => openShopOnWeb(pack.id)}>
              <ExternalLink size={13} color="#ffffff" />
              <Text className="text-xs font-semibold text-white">
                {pack.price}
              </Text>
            </Button>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
