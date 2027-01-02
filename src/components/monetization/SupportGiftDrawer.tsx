import React, { useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Coins, X } from "lucide-react-native";
import {
  fetchMyWallet,
  fetchShopCatalog,
  sendSupportGift,
  type GiftItem,
} from "@/lib/data/shopRepository";
import { triggerHaptic } from "@/lib/utils/haptics";
import { useAuth } from "@/providers/AuthProvider";

export function SupportGiftDrawer({
  visible,
  onClose,
  recipientId,
  recipientName,
  source,
  refId,
}: {
  visible: boolean;
  onClose: () => void;
  recipientId: string;
  recipientName: string;
  source: "post" | "video" | "reel" | "blog" | "live" | "chat" | "profile";
  refId?: string | null;
}) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  const [sending, setSending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const { data: catalog } = useQuery({
    queryKey: ["shop-catalog"],
    queryFn: fetchShopCatalog,
    enabled: visible,
  });

  const { data: wallet } = useQuery({
    queryKey: ["my-wallet", userId],
    queryFn: () => fetchMyWallet(userId),
    enabled: Boolean(visible && userId),
  });

  const handleSend = async (gift: GiftItem) => {
    if (!isAuthenticated) {
      onClose();
      router.push("/auth");
      return;
    }
    triggerHaptic("light");
    setSending(gift.slug);
    setFeedback(null);
    try {
      await sendSupportGift({
        recipientId,
        giftSlug: gift.slug,
        source,
        refId,
      });
      setFeedback({
        ok: true,
        text: `Sent ${gift.emoji} ${gift.name} to ${recipientName}!`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-wallet", userId] }),
        queryClient.invalidateQueries({ queryKey: ["my-wallet-tx", userId] }),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not send support.";
      setFeedback({
        ok: false,
        text: msg.includes("INSUFFICIENT_CREDITS")
          ? "Not enough credits — tap + Top Up."
          : msg,
      });
    } finally {
      setSending(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.72)",
          justifyContent: "flex-end",
        }}
      >
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: "#0e0c0b",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderTopWidth: 1.5,
            borderColor: "#352e27",
            padding: 18,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View>
              <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                Support {recipientName}
              </Text>
              <Text style={{ fontSize: 11.5, color: "#9e968b" }}>
                Balance: {wallet?.balance_credits ?? 0} cr
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={() => {
                  onClose();
                  router.push("/shop" as never);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 11,
                  paddingVertical: 5,
                }}
              >
                <Coins size={12} color="#000000" />
                <Text style={{ fontSize: 11, fontWeight: "900", color: "#000000" }}>+ Top Up</Text>
              </Pressable>
              <Pressable onPress={onClose} hitSlop={8}>
                <X size={20} color="#9e968b" />
              </Pressable>
            </View>
          </View>

          {feedback ? (
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: "700",
                color: feedback.ok ? "#6ee7b7" : "#fca5a5",
                textAlign: "center",
              }}
            >
              {feedback.text}
            </Text>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
            {(catalog?.gifts ?? []).map((gift) => (
              <Pressable
                key={gift.id}
                disabled={Boolean(sending)}
                onPress={() => void handleSend(gift)}
                style={{
                  width: "18%",
                  minWidth: 62,
                  flexGrow: 1,
                  borderRadius: 14,
                  borderWidth: 1.2,
                  borderStyle: "dashed",
                  borderColor: "#3a322a",
                  backgroundColor: "#151210",
                  paddingVertical: 12,
                  alignItems: "center",
                  gap: 3,
                }}
              >
                {sending === gift.slug ? (
                  <ActivityIndicator size="small" color="#fa8231" />
                ) : (
                  <Text style={{ fontSize: 26 }}>{gift.emoji}</Text>
                )}
                <Text style={{ fontSize: 11, fontWeight: "800", color: "#f5f0e6" }}>
                  {gift.name}
                </Text>
                <Text style={{ fontSize: 10, fontWeight: "800", color: "#c8a34b" }}>
                  {gift.cost_credits} cr
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
