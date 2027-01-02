import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Coins, Percent, Save } from "lucide-react-native";
import {
  fetchAdminEconomy,
  saveAdminEconomy,
  saveAdminGiftTier,
  type GiftTierRule,
} from "@/lib/data/shopRepository";

export function AdminEconomyTab() {
  const queryClient = useQueryClient();
  const [buyCut, setBuyCut] = useState("0");
  const [redeemCut, setRedeemCut] = useState("5");
  const [sandboxMode, setSandboxMode] = useState(true);
  const [tierDrafts, setTierDrafts] = useState<Record<string, { cut: string; label: string }>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-economy"],
    queryFn: fetchAdminEconomy,
  });

  useEffect(() => {
    if (!data) return;
    setBuyCut(String(data.settings.buy_cut_pct ?? 0));
    setRedeemCut(String(data.settings.redeem_cut_pct ?? 5));
    setSandboxMode(Boolean(data.settings.sandbox_mode));
    const map: Record<string, { cut: string; label: string }> = {};
    for (const t of data.tiers) {
      map[t.id] = { cut: String(t.platform_cut_pct), label: t.label };
    }
    setTierDrafts(map);
  }, [data]);

  const handleSaveSettings = async () => {
    setSaving(true);
    setNotice(null);
    try {
      await saveAdminEconomy({
        buy_cut_pct: Math.max(0, Math.min(50, Number(buyCut) || 0)),
        redeem_cut_pct: Math.max(0, Math.min(50, Number(redeemCut) || 0)),
        sandbox_mode: sandboxMode,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-economy"] }),
        queryClient.invalidateQueries({ queryKey: ["shop-catalog"] }),
      ]);
      setNotice("Economy settings saved ✓");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTier = async (tier: GiftTierRule) => {
    const draft = tierDrafts[tier.id];
    if (!draft) return;
    setSaving(true);
    setNotice(null);
    try {
      await saveAdminGiftTier({
        id: tier.id,
        platform_cut_pct: Math.max(0, Math.min(90, Number(draft.cut) || 0)),
        label: draft.label,
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-economy"] });
      setNotice(`Updated "${draft.label}" → ${draft.cut}% cut ✓`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not update tier.");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return <ActivityIndicator color="#fa8231" style={{ paddingVertical: 32 }} />;
  }

  return (
    <View style={{ gap: 14 }}>
      {notice ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "rgba(16,185,129,0.45)",
            backgroundColor: "rgba(16,185,129,0.1)",
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <CheckCircle2 size={14} color="#10b981" />
          <Text style={{ fontSize: 12, fontWeight: "700", color: "#6ee7b7" }}>{notice}</Text>
        </View>
      ) : null}

      {/* Global Economy Settings */}
      <View
        style={{
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "#2e2c2a",
          backgroundColor: "#131315",
          padding: 16,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <Coins size={16} color="#fa8231" />
          <Text style={{ fontSize: 14.5, fontWeight: "800", color: "#f5f0e6" }}>
            Global Economy &amp; Cuts
          </Text>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 11, color: "#9e9890", fontWeight: "700" }}>
              Buy Margin Cut (%)
            </Text>
            <TextInput
              value={buyCut}
              onChangeText={setBuyCut}
              keyboardType="numeric"
              style={{
                borderRadius: 10,
                borderWidth: 1,
                borderColor: "#2e2c2a",
                backgroundColor: "#0a0a0b",
                color: "#f5f0e6",
                paddingHorizontal: 12,
                paddingVertical: 8,
                fontSize: 14,
                fontWeight: "700",
              }}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 11, color: "#9e9890", fontWeight: "700" }}>
              Redeem / Payout Fee (%)
            </Text>
            <TextInput
              value={redeemCut}
              onChangeText={setRedeemCut}
              keyboardType="numeric"
              style={{
                borderRadius: 10,
                borderWidth: 1,
                borderColor: "#2e2c2a",
                backgroundColor: "#0a0a0b",
                color: "#f5f0e6",
                paddingHorizontal: 12,
                paddingVertical: 8,
                fontSize: 14,
                fontWeight: "700",
              }}
            />
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#f5f0e6" }}>
              Sandbox Test Mode
            </Text>
            <Text style={{ fontSize: 11, color: "#9e9890" }}>
              Allows free test top-ups on /shop while building Phase 2
            </Text>
          </View>
          <Switch
            value={sandboxMode}
            onValueChange={setSandboxMode}
            trackColor={{ false: "#2a2825", true: "#fa8231" }}
          />
        </View>

        <Pressable
          onPress={() => void handleSaveSettings()}
          disabled={saving}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            borderRadius: 10,
            backgroundColor: "#fa8231",
            paddingVertical: 10,
          }}
        >
          <Save size={14} color="#000000" />
          <Text style={{ fontSize: 13, fontWeight: "900", color: "#000000" }}>
            {saving ? "Saving…" : "Save Economy Settings"}
          </Text>
        </Pressable>
      </View>

      {/* Tiered Gift Platform Cuts */}
      <View
        style={{
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "#2e2c2a",
          backgroundColor: "#131315",
          padding: 16,
          gap: 11,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <Percent size={15} color="#c8a34b" />
          <Text style={{ fontSize: 14.5, fontWeight: "800", color: "#f5f0e6" }}>
            Support Gift Platform Cuts (Tiered)
          </Text>
        </View>
        <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
          Decide how much Postrama keeps per gift tier. Creators automatically receive the remaining net %.
        </Text>

        {(data?.tiers ?? []).map((tier) => {
          const draft = tierDrafts[tier.id] ?? { cut: String(tier.platform_cut_pct), label: tier.label };
          return (
            <View
              key={tier.id}
              style={{
                borderRadius: 12,
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: "#352e27",
                backgroundColor: "#0c0b0b",
                padding: 12,
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "800", color: "#f5f0e6" }}>
                {tier.min_credits}–{tier.max_credits ?? "∞"} credits
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TextInput
                  value={draft.label}
                  onChangeText={(v) =>
                    setTierDrafts((prev) => ({
                      ...prev,
                      [tier.id]: { ...draft, label: v },
                    }))
                  }
                  style={{
                    flex: 1,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: "#2a2825",
                    backgroundColor: "#050506",
                    color: "#e5dfd5",
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    fontSize: 12,
                  }}
                />
                <TextInput
                  value={draft.cut}
                  onChangeText={(v) =>
                    setTierDrafts((prev) => ({
                      ...prev,
                      [tier.id]: { ...draft, cut: v },
                    }))
                  }
                  keyboardType="numeric"
                  style={{
                    width: 64,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: "#fa8231",
                    backgroundColor: "#050506",
                    color: "#fa8231",
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    fontSize: 13,
                    fontWeight: "900",
                    textAlign: "center",
                  }}
                />
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#9e9890" }}>%</Text>
                <Pressable
                  onPress={() => void handleSaveTier(tier)}
                  disabled={saving}
                  style={{
                    borderRadius: 8,
                    backgroundColor: "#261c14",
                    borderWidth: 1,
                    borderColor: "#fa8231",
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "800", color: "#fa8231" }}>Save</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
