import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Gift,
  History,
  ShieldCheck,
  Sparkles,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import {
  fetchMyTransactions,
  fetchMyWallet,
  fetchShopCatalog,
  sandboxTopupCredits,
  type CreditPack,
} from "@/lib/data/shopRepository";
import { triggerHaptic } from "@/lib/utils/haptics";
import { useAuth } from "@/providers/AuthProvider";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

function shortKey(key: string): string {
  if (!key) return "";
  const parts = key.split(":");
  const last = parts[parts.length - 1] ?? key;
  return last.length > 8 ? `${last.slice(0, 8)}…` : last;
}

/**
 * Phase 2 — Concept A: Doodled Zine Market (/shop)
 * Uses compliance-safe wording (credits / support / balance) + non-transferable disclaimer.
 * Connected to atomic double-entry ledger with UNIQUE idempotency_key.
 */
export default function ShopScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;

  const [tab, setTab] = useState<"packs" | "gifts" | "history">("packs");
  const [busyPack, setBusyPack] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Shop — Postrama";
    }
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 16000,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [spinAnim]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const ringRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const { data: catalog, isLoading: loadingCatalog } = useQuery({
    queryKey: ["shop-catalog"],
    queryFn: fetchShopCatalog,
  });

  const { data: wallet } = useQuery({
    queryKey: ["my-wallet", userId],
    queryFn: () => fetchMyWallet(userId),
    enabled: Boolean(userId),
  });

  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ["my-wallet-tx", userId],
    queryFn: () => fetchMyTransactions(userId),
    enabled: Boolean(userId && tab === "history"),
  });

  const handleBuyPack = async (pack: CreditPack) => {
    if (!isAuthenticated) {
      router.push({ pathname: "/auth", params: { next: "/shop" } });
      return;
    }
    if (!catalog?.settings?.sandbox_mode) {
      setNotice({ ok: false, text: "Live payment gateway checkout is not enabled in preview yet." });
      return;
    }
    triggerHaptic("light");
    setBusyPack(pack.slug);
    setNotice(null);
    try {
      const res = await sandboxTopupCredits(pack.slug);
      setNotice({
        ok: true,
        text: `Added +${res.amount} credits! New balance: ${res.balance_credits} cr (Sandbox)`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-wallet", userId] }),
        queryClient.invalidateQueries({ queryKey: ["my-wallet-tx", userId] }),
      ]);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : "Could not process test top-up.",
      });
    } finally {
      setBusyPack(null);
    }
  };

  const packs = catalog?.packs ?? [];
  const gifts = catalog?.gifts ?? [];
  const isSandbox = catalog?.settings?.sandbox_mode ?? true;

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: "#000000" }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 100,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 680, gap: 16 }}>
          {/* Doodled Header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Pressable
                onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "#131315",
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowLeft size={17} color="#f5f0e6" />
              </Pressable>
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Sparkles size={17} color="#fa8231" />
                  <Text style={{ fontSize: 21, fontWeight: "900", color: "#f5f0e6", letterSpacing: -0.3 }}>
                    Postrama Shop
                  </Text>
                </View>
                <Svg width={108} height={6} viewBox="0 0 108 6">
                  <Path
                    d="M1 3 Q14 0 27 3 T54 3 T81 3 T107 3"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
            </View>

            <View
              style={{
                borderRadius: 8,
                borderWidth: 1.3,
                borderStyle: "dashed",
                borderColor: isSandbox ? "#c8a34b" : "#10b981",
                backgroundColor: isSandbox ? "rgba(200,163,75,0.1)" : "rgba(16,185,129,0.1)",
                paddingHorizontal: 10,
                paddingVertical: 4,
                transform: [{ rotate: "-2deg" }],
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "900",
                  letterSpacing: 0.7,
                  color: isSandbox ? "#c8a34b" : "#10b981",
                }}
              >
                {isSandbox ? "SANDBOX" : "LIVE"}
              </Text>
            </View>
          </View>

          {/* Doodled Credits Balance Hero Card */}
          <View
            style={{
              borderRadius: 22,
              borderWidth: 1.4,
              borderStyle: "dashed",
              borderColor: "#423326",
              backgroundColor: "#0e0c0a",
              padding: 18,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ width: 54, height: 54, alignItems: "center", justifyContent: "center" }}>
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    width: 54,
                    height: 54,
                    transform: [{ rotate: ringRotate }],
                  }}
                >
                  <Svg width={54} height={54} viewBox="0 0 60 60">
                    <Circle
                      cx={30}
                      cy={30}
                      r={27}
                      fill="none"
                      stroke="#fa8231"
                      strokeWidth={2}
                      strokeDasharray="10 5 3 5 7 5"
                      strokeLinecap="round"
                    />
                  </Svg>
                </Animated.View>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: "#000000",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Coins size={20} color="#fa8231" />
                </View>
              </View>

              <View>
                <Text style={{ fontSize: 10, fontWeight: "800", color: "#c8a34b", letterSpacing: 0.9 }}>
                  CREDITS BALANCE
                </Text>
                <Text style={{ fontSize: 30, fontWeight: "900", color: "#f5f0e6", lineHeight: 34 }}>
                  {isAuthenticated ? (wallet?.balance_credits ?? 0).toLocaleString() : "0"}
                  <Text style={{ fontSize: 14, color: "#fa8231", fontWeight: "800" }}> cr</Text>
                </Text>
                {isAuthenticated && (wallet?.total_earned_credits ?? 0) > 0 ? (
                  <Text style={{ fontSize: 11, color: "#6ee7b7", fontWeight: "700" }}>
                    Earned: {wallet?.total_earned_credits.toLocaleString()} cr
                  </Text>
                ) : null}
              </View>
            </View>

            {!isAuthenticated ? (
              <Pressable
                onPress={() => router.push({ pathname: "/auth", params: { next: "/shop" } })}
                style={{
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 16,
                  paddingVertical: 9,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "900", color: "#000000" }}>Sign In</Text>
              </Pressable>
            ) : null}
          </View>

          {notice ? (
            <View
              style={{
                borderRadius: 12,
                borderWidth: 1.2,
                borderColor: notice.ok ? "rgba(16,185,129,0.5)" : "rgba(248,113,113,0.5)",
                backgroundColor: notice.ok ? "rgba(16,185,129,0.1)" : "rgba(248,113,113,0.1)",
                paddingHorizontal: 13,
                paddingVertical: 9,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              {notice.ok ? <CheckCircle2 size={15} color="#10b981" /> : null}
              <Text style={{ fontSize: 12.5, fontWeight: "700", color: notice.ok ? "#6ee7b7" : "#fca5a5", flex: 1 }}>
                {notice.text}
              </Text>
            </View>
          ) : null}

          {/* Doodled Tab Bar */}
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              backgroundColor: "#0e0e10",
              borderWidth: 1.2,
              borderColor: "#262421",
              borderRadius: 999,
              padding: 4,
            }}
          >
            {(
              [
                { id: "packs", label: "Packs", Icon: Coins },
                { id: "gifts", label: "Gifts", Icon: Gift },
                { id: "history", label: "Ledger", Icon: History },
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              const Icon = t.Icon;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    triggerHaptic("light");
                    setTab(t.id);
                  }}
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    borderRadius: 999,
                    paddingVertical: 8,
                    backgroundColor: active ? "#fa8231" : "transparent",
                  }}
                >
                  <Icon size={14} color={active ? "#000000" : "#9e9890"} />
                  <Text style={{ fontSize: 12.5, fontWeight: active ? "900" : "700", color: active ? "#000000" : "#9e9890" }}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* TAB 1: TOP-UP PACKS (2x2 Doodled Zine Grid) */}
          {tab === "packs" ? (
            loadingCatalog ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 32 }} />
            ) : (
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                  {packs.map((pack, idx) => {
                    const total = pack.base_credits + pack.bonus_credits;
                    const popular = pack.badge === "POPULAR";
                    const busy = busyPack === pack.slug;
                    return (
                      <Pressable
                        key={pack.id}
                        disabled={Boolean(busyPack)}
                        onPress={() => void handleBuyPack(pack)}
                        style={({ pressed }) => ({
                          width: "48%",
                          flexGrow: 1,
                          borderRadius: 18,
                          borderWidth: 1.5,
                          borderStyle: "dashed",
                          borderColor: popular ? "#fa8231" : "#3a322a",
                          backgroundColor: popular ? "rgba(250,130,49,0.08)" : "#12100e",
                          padding: 16,
                          gap: 6,
                          position: "relative",
                          transform: [{ rotate: idx % 2 === 0 ? "-0.5deg" : "0.5deg" }],
                          opacity: pressed ? 0.8 : 1,
                        })}
                      >
                        {pack.badge ? (
                          <View
                            style={{
                              position: "absolute",
                              top: -10,
                              right: 12,
                              backgroundColor: popular ? "#fa8231" : "#c8a34b",
                              borderRadius: 6,
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              transform: [{ rotate: "3deg" }],
                            }}
                          >
                            <Text style={{ fontSize: 9.5, fontWeight: "900", color: "#000000", letterSpacing: 0.4 }}>
                              {pack.badge}
                            </Text>
                          </View>
                        ) : null}

                        <Text style={{ fontSize: 11, fontWeight: "800", color: "#9e968b" }}>
                          {pack.name}
                        </Text>
                        <Text style={{ fontSize: 22, fontWeight: "900", color: "#f5f0e6" }}>
                          {total.toLocaleString()} <Text style={{ fontSize: 12, color: "#fa8231" }}>cr</Text>
                        </Text>
                        {pack.bonus_credits > 0 ? (
                          <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#c8a34b" }}>
                            {pack.base_credits} + {pack.bonus_credits} bonus
                          </Text>
                        ) : (
                          <Text style={{ fontSize: 10.5, color: "#6d675f" }}>
                            Instant credit top-up
                          </Text>
                        )}
                        <View
                          style={{
                            marginTop: 6,
                            alignSelf: "flex-start",
                            borderRadius: 999,
                            backgroundColor: popular ? "#fa8231" : "#221e1a",
                            borderWidth: popular ? 0 : 1,
                            borderColor: "#3a322a",
                            paddingHorizontal: 13,
                            paddingVertical: 6,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: "900", color: popular ? "#000000" : "#f5f0e6" }}>
                            {busy ? "Adding…" : `₹${pack.inr_price}${isSandbox ? " (Test)" : ""}`}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Preview of Gifts right below Packs (Concept A) */}
                <View style={{ marginTop: 4, gap: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: "800", color: "#9e968b", letterSpacing: 0.7 }}>
                    SUPPORT GIFTS CATALOG
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>
                    {gifts.map((g, i) => (
                      <View
                        key={g.id}
                        style={{
                          minWidth: 78,
                          borderRadius: 14,
                          borderWidth: 1.2,
                          borderStyle: "dashed",
                          borderColor: "#352e27",
                          backgroundColor: "#12100e",
                          paddingVertical: 11,
                          paddingHorizontal: 10,
                          alignItems: "center",
                          gap: 3,
                          transform: [{ rotate: i % 2 === 0 ? "-1deg" : "1deg" }],
                        }}
                      >
                        <Text style={{ fontSize: 24 }}>{g.emoji}</Text>
                        <Text style={{ fontSize: 11, fontWeight: "800", color: "#f5f0e6" }}>{g.name}</Text>
                        <Text style={{ fontSize: 10, fontWeight: "800", color: "#c8a34b" }}>
                          {g.cost_credits} cr
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              </View>
            )
          ) : null}

          {/* TAB 2: GIFTS CATALOG */}
          {tab === "gifts" ? (
            <View style={{ gap: 10 }}>
              {gifts.map((g) => (
                <View
                  key={g.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderRadius: 16,
                    borderWidth: 1.2,
                    borderStyle: "dashed",
                    borderColor: "#352e27",
                    backgroundColor: "#12100e",
                    paddingHorizontal: 16,
                    paddingVertical: 13,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <Text style={{ fontSize: 28 }}>{g.emoji}</Text>
                    <View>
                      <Text style={{ fontSize: 15, fontWeight: "800", color: "#f5f0e6" }}>{g.name}</Text>
                      <Text style={{ fontSize: 11.5, color: "#9e968b" }}>
                        Send on Live, Reels, Videos, Blogs, Posts &amp; Chat
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#c8a34b",
                      backgroundColor: "rgba(200,163,75,0.12)",
                      paddingHorizontal: 12,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "900", color: "#c8a34b" }}>
                      {g.cost_credits} cr
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {/* TAB 3: IMMUTABLE LEDGER HISTORY */}
          {tab === "history" ? (
            !isAuthenticated ? (
              <Text style={{ textAlign: "center", color: "#9e968b", paddingVertical: 28 }}>
                Sign in to view your immutable credits ledger.
              </Text>
            ) : loadingTx ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 32 }} />
            ) : transactions.length === 0 ? (
              <View
                style={{
                  borderRadius: 16,
                  borderWidth: 1.2,
                  borderStyle: "dashed",
                  borderColor: "#2e2c2a",
                  padding: 32,
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <History size={24} color="#6e6860" />
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
                  No transactions yet
                </Text>
                <Text style={{ fontSize: 12, color: "#9e968b" }}>
                  Try a Sandbox pack in the Packs tab to see your atomic ledger in action.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {transactions.map((tx) => {
                  const isCredit = tx.direction === "credit";
                  return (
                    <View
                      key={tx.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: "#252320",
                        backgroundColor: "#0e0d0f",
                        paddingHorizontal: 14,
                        paddingVertical: 11,
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                        <View
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 16,
                            backgroundColor: isCredit ? "rgba(16,185,129,0.14)" : "rgba(250,130,49,0.14)",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {isCredit ? (
                            <ArrowDownLeft size={16} color="#10b981" />
                          ) : (
                            <ArrowUpRight size={16} color="#fa8231" />
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "800", color: "#f5f0e6" }}>
                            {tx.reason}
                          </Text>
                          <Text
                            style={{
                              fontSize: 10,
                              color: "#767067",
                              fontFamily: Platform.OS === "web" ? "ui-monospace, monospace" : "monospace",
                            }}
                          >
                            ref:{shortKey(tx.idempotency_key)} · bal {tx.balance_after} cr
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: "900",
                          color: isCredit ? "#6ee7b7" : "#f5f0e6",
                        }}
                      >
                        {isCredit ? "+" : "-"}
                        {tx.amount} cr
                      </Text>
                    </View>
                  );
                })}
              </View>
            )
          ) : null}

          {/* Non-Transferable Compliance Disclaimer */}
          <View
            style={{
              marginTop: 6,
              borderTopWidth: 1,
              borderTopColor: "#24211e",
              borderStyle: "dashed",
              paddingTop: 12,
              flexDirection: "row",
              gap: 8,
              alignItems: "flex-start",
            }}
          >
            <ShieldCheck size={15} color="#7d776f" style={{ marginTop: 1 }} />
            <Text style={{ flex: 1, fontSize: 10.5, color: "#7d776f", lineHeight: 16 }}>
              Non-transferable in-app credits for supporting creators and unlocking digital perks on Postrama. Every transaction is protected by an atomic double-entry ledger and unique idempotency key. Platform cuts are configurable in /admin.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
