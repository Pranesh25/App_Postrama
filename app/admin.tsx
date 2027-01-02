import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Flag,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AdminEconomyTab } from "@/components/admin/AdminEconomyTab";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/AuthProvider";

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";
const MUTED = "#9e9890";
const CARD = "#131315";
const BORDER = "#2e2c2a";
const GREEN = "#10b981";
const RED = "#f87171";

type GuardrailRow = {
  provider: string;
  label: string;
  daily_limit: number;
  auto_stop_pct: number;
  per_user_daily_limit: number;
  fallback_to_free: boolean;
  enabled: boolean;
  updated_at: string;
};

type UsageRow = {
  usage_date: string;
  provider: string;
  request_count: number;
  char_count: number;
  blocked_count: number;
};

type ReportRow = {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  conversation_id: string | null;
  post_id: string | null;
  reason: string;
  status: "open" | "reviewed" | "dismissed";
  admin_note: string | null;
  created_at: string;
};

type ProfileLite = {
  id: string;
  username: string | null;
  display_name: string | null;
};

function shortId(id: string): string {
  if (!id || id.length < 10) return id;
  return `${id.slice(0, 4)}…${id.slice(-4)}`;
}

export default function AdminScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [tab, setTab] = useState<"api" | "reports" | "economy">("api");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "reviewed" | "dismissed">("all");
  const [reportSearch, setReportSearch] = useState("");
  const [savingGuardrails, setSavingGuardrails] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Local editable state for Gemini guardrails
  const [geminiDailyLimit, setGeminiDailyLimit] = useState("1500");
  const [geminiAutoStopPct, setGeminiAutoStopPct] = useState("80");
  const [geminiPerUserLimit, setGeminiPerUserLimit] = useState("50");
  const [geminiFallback, setGeminiFallback] = useState(true);
  const [geminiEnabled, setGeminiEnabled] = useState(true);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Admin Console — Postrama";
    }
  }, []);

  // Ask Postgres directly whether the signed-in user holds super_admin role
  const { data: isSuperAdmin = false, isLoading: checkingRole } = useQuery({
    queryKey: ["admin-check", user?.id],
    queryFn: async () => {
      if (!supabase || !user?.id) return false;
      const { data, error } = await supabase.rpc("is_super_admin");
      if (error) return false;
      return Boolean(data);
    },
    enabled: Boolean(isAuthenticated && user?.id),
  });

  const todayIso = new Date().toISOString().split("T")[0];

  const { data: apiData, isFetching: refreshingApi } = useQuery({
    queryKey: ["admin-api-overview", todayIso],
    queryFn: async () => {
      if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
      const [guardrailsRes, usageRes, statusRes] = await Promise.all([
        supabase.from("api_guardrails").select("*").order("provider"),
        supabase.from("api_usage_daily").select("*").eq("usage_date", todayIso),
        supabase.functions.invoke("admin-status"),
      ]);
      const secrets: Record<string, boolean> =
        !statusRes.error && statusRes.data?.secrets ? statusRes.data.secrets : {};
      return {
        guardrails: (guardrailsRes.data ?? []) as GuardrailRow[],
        usage: (usageRes.data ?? []) as UsageRow[],
        secrets,
      };
    },
    enabled: Boolean(isSuperAdmin),
  });

  useEffect(() => {
    const gemini = apiData?.guardrails.find((g) => g.provider === "gemini");
    if (gemini) {
      setGeminiDailyLimit(String(gemini.daily_limit));
      setGeminiAutoStopPct(String(gemini.auto_stop_pct));
      setGeminiPerUserLimit(String(gemini.per_user_daily_limit));
      setGeminiFallback(Boolean(gemini.fallback_to_free));
      setGeminiEnabled(Boolean(gemini.enabled));
    }
  }, [apiData?.guardrails]);

  const { data: reportsData, isFetching: refreshingReports } = useQuery({
    queryKey: ["admin-reports"],
    queryFn: async () => {
      if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
      const { data: reports, error } = await supabase
        .from("user_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      const rows = (reports ?? []) as ReportRow[];
      const userIds = Array.from(new Set(rows.map((r) => r.reported_user_id).filter(Boolean)));
      const profMap = new Map<string, ProfileLite>();
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from("public_profiles")
          .select("id, username, display_name")
          .in("id", userIds);
        (profs ?? []).forEach((p) => {
          if (p.id) profMap.set(p.id, p as ProfileLite);
        });
      }
      return { rows, profMap };
    },
    enabled: Boolean(isSuperAdmin),
  });

  const handleSaveGuardrails = async () => {
    if (!supabase) return;
    setSavingGuardrails(true);
    setSaveNotice(null);
    try {
      const dailyLimit = Math.max(10, Math.min(100000, parseInt(geminiDailyLimit, 10) || 1500));
      const autoStopPct = Math.max(10, Math.min(100, parseInt(geminiAutoStopPct, 10) || 80));
      const perUser = Math.max(1, Math.min(5000, parseInt(geminiPerUserLimit, 10) || 50));

      const { error } = await supabase
        .from("api_guardrails")
        .update({
          daily_limit: dailyLimit,
          auto_stop_pct: autoStopPct,
          per_user_daily_limit: perUser,
          fallback_to_free: geminiFallback,
          enabled: geminiEnabled,
          updated_at: new Date().toISOString(),
        })
        .eq("provider", "gemini");

      if (error) throw error;
      setSaveNotice("Guardrails saved!");
      await queryClient.invalidateQueries({ queryKey: ["admin-api-overview"] });
    } catch (e) {
      setSaveNotice(`Error: ${(e as Error).message}`);
    } finally {
      setSavingGuardrails(false);
    }
  };

  const handleReportStatus = async (
    reportId: string,
    status: "open" | "reviewed" | "dismissed"
  ) => {
    if (!supabase) return;
    await supabase
      .from("user_reports")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", reportId);
    await queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
  };

  const usageMap = useMemo(() => {
    const map = new Map<string, UsageRow>();
    (apiData?.usage ?? []).forEach((u) => map.set(u.provider, u));
    return map;
  }, [apiData?.usage]);

  const totalRequestsToday = useMemo(
    () => (apiData?.usage ?? []).reduce((sum, r) => sum + (r.request_count ?? 0), 0),
    [apiData?.usage]
  );

  const geminiGuardrail = apiData?.guardrails.find((g) => g.provider === "gemini");
  const geminiLimit = geminiGuardrail?.daily_limit ?? 1500;
  const geminiStopPct = geminiGuardrail?.auto_stop_pct ?? 80;
  const geminiUsed = usageMap.get("gemini")?.request_count ?? 0;
  const geminiBlocked = usageMap.get("gemini")?.blocked_count ?? 0;

  // Report counts & filters
  const allReports = reportsData?.rows ?? [];
  const profMap = reportsData?.profMap ?? new Map<string, ProfileLite>();

  const countByUser = useMemo(() => {
    const m = new Map<string, number>();
    allReports.forEach((r) => m.set(r.reported_user_id, (m.get(r.reported_user_id) ?? 0) + 1));
    return m;
  }, [allReports]);

  const openCount = allReports.filter((r) => r.status === "open").length;
  const reviewedCount = allReports.filter((r) => r.status === "reviewed").length;
  const dismissedCount = allReports.filter((r) => r.status === "dismissed").length;
  const repeatOffenders = Array.from(countByUser.values()).filter((c) => c >= 3).length;

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return allReports.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      const prof = profMap.get(r.reported_user_id);
      return (
        r.reported_user_id.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        (prof?.username ?? "").toLowerCase().includes(q)
      );
    });
  }, [allReports, statusFilter, reportSearch, profMap]);

  if (authLoading || checkingRole) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={ORANGE} />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated || !isSuperAdmin) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <ShieldAlert size={40} color={RED} />
          <Text style={{ fontSize: 20, fontWeight: "800", color: TEXT, marginTop: 12 }}>
            Super Admin Only
          </Text>
          <Text style={{ fontSize: 13.5, color: MUTED, textAlign: "center", maxWidth: 340 }}>
            {isAuthenticated
              ? "Your account does not have super_admin access to this console."
              : "Please sign in with your admin account to continue."}
          </Text>
          <Pressable
            onPress={() =>
              isAuthenticated
                ? router.replace("/")
                : router.push({ pathname: "/auth", params: { next: "/admin" } })
            }
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>
              {isAuthenticated ? "Back to Feed" : "Sign In"}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.iconBtn}
        >
          <ArrowLeft size={18} color={TEXT} />
        </Pressable>
        <Text style={styles.headerTitle}>Admin Console</Text>
        <View style={styles.adminBadge}>
          <Shield size={12} color={GOLD} />
          <Text style={styles.adminBadgeText}>Super Admin Only</Text>
        </View>
        <Pressable
          onPress={() => {
            void queryClient.invalidateQueries({ queryKey: ["admin-api-overview"] });
            void queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
          }}
          style={styles.iconBtn}
        >
          <RefreshCw
            size={15}
            color={refreshingApi || refreshingReports ? ORANGE : TEXT}
          />
        </Pressable>
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        <Pressable
          onPress={() => setTab("api")}
          style={[styles.tabBtn, tab === "api" && styles.tabBtnActive]}
        >
          <KeyRound size={14} color={tab === "api" ? ORANGE : MUTED} />
          <Text style={[styles.tabText, tab === "api" && { color: ORANGE }]}>
            API Keys & Usage
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("reports")}
          style={[styles.tabBtn, tab === "reports" && styles.tabBtnActive]}
        >
          <Flag size={14} color={tab === "reports" ? ORANGE : MUTED} />
          <Text style={[styles.tabText, tab === "reports" && { color: ORANGE }]}>
            Reports ({openCount})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("economy")}
          style={[styles.tabBtn, tab === "economy" && styles.tabBtnActive]}
        >
          <Shield size={14} color={tab === "economy" ? ORANGE : MUTED} />
          <Text style={[styles.tabText, tab === "economy" && { color: ORANGE }]}>
            Cuts
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === "economy" ? (
          <AdminEconomyTab />
        ) : tab === "api" ? (
          <>
            {/* KPI Summary */}
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Today's Requests</Text>
                <Text style={styles.kpiValue}>
                  {totalRequestsToday.toLocaleString()}
                </Text>
                <Text style={styles.kpiSub}>
                  Gemini: {geminiUsed} / {geminiLimit}
                </Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Kill-Switch Status</Text>
                <Text style={[styles.kpiValue, { color: geminiEnabled ? GREEN : MUTED, fontSize: 18 }]}>
                  {geminiEnabled ? `Armed (${geminiStopPct}%)` : "Paused"}
                </Text>
                <Text style={styles.kpiSub}>
                  {geminiBlocked} capped today
                </Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Estimated Cost Today</Text>
                <Text style={[styles.kpiValue, { color: GREEN }]}>$0.00</Text>
                <Text style={styles.kpiSub}>Free tier + keyless fallback</Text>
              </View>
            </View>

            {/* Secret Status Rows */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>
                Configured API Keys (Server-side Secrets)
              </Text>
              <Text style={styles.sectionHint}>
                Add keys in Supabase Dashboard → Edge Functions → Secrets. Raw keys are never exposed to browsers.
              </Text>

              {(apiData?.guardrails ?? []).map((g) => {
                const isSet = Boolean(apiData?.secrets?.[g.provider]);
                const used = usageMap.get(g.provider)?.request_count ?? 0;
                const pct = Math.min(100, Math.round((used / Math.max(1, g.daily_limit)) * 100));
                return (
                  <View key={g.provider} style={styles.providerRow}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <Text style={styles.providerName}>{g.label}</Text>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              borderColor: isSet ? "#14532d" : BORDER,
                              backgroundColor: isSet ? "rgba(16,185,129,0.12)" : "#1a1a1d",
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: "700", color: isSet ? GREEN : MUTED }}>
                            {g.provider === "translate_free"
                              ? "Keyless · $0"
                              : isSet
                              ? "Configured"
                              : "Not set"}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${pct}%` }]} />
                      </View>
                      <Text style={styles.providerSub}>
                        {used} / {g.daily_limit} daily req ({pct}%)
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Safety Guardrails */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Safety Guardrails (Gemini)</Text>

              <View style={styles.controlGrid}>
                <View style={styles.controlField}>
                  <Text style={styles.fieldLabel}>Daily hard limit (requests)</Text>
                  <TextInput
                    value={geminiDailyLimit}
                    onChangeText={setGeminiDailyLimit}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
                <View style={styles.controlField}>
                  <Text style={styles.fieldLabel}>Auto-stop threshold (%)</Text>
                  <TextInput
                    value={geminiAutoStopPct}
                    onChangeText={setGeminiAutoStopPct}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
                <View style={styles.controlField}>
                  <Text style={styles.fieldLabel}>Per-user daily cap</Text>
                  <TextInput
                    value={geminiPerUserLimit}
                    onChangeText={setGeminiPerUserLimit}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Enable Gemini API</Text>
                <Switch
                  value={geminiEnabled}
                  onValueChange={setGeminiEnabled}
                  trackColor={{ false: "#2e2c2a", true: "rgba(250,130,49,0.5)" }}
                  thumbColor={geminiEnabled ? ORANGE : "#9e9890"}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>
                  Auto-fallback to free keyless translate when capped
                </Text>
                <Switch
                  value={geminiFallback}
                  onValueChange={setGeminiFallback}
                  trackColor={{ false: "#2e2c2a", true: "rgba(250,130,49,0.5)" }}
                  thumbColor={geminiFallback ? ORANGE : "#9e9890"}
                />
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 6 }}>
                <Pressable
                  onPress={() => void handleSaveGuardrails()}
                  disabled={savingGuardrails}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>
                    {savingGuardrails ? "Saving..." : "Save Guardrails"}
                  </Text>
                </Pressable>
                {saveNotice ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <CheckCircle2 size={14} color={GREEN} />
                    <Text style={{ fontSize: 12.5, color: GREEN }}>{saveNotice}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </>
        ) : (
          <>
            {/* Reports KPIs */}
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Open Reports</Text>
                <Text style={styles.kpiValue}>{openCount}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Unique Users Reported</Text>
                <Text style={styles.kpiValue}>{countByUser.size}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Repeat Offenders (3+)</Text>
                <Text style={[styles.kpiValue, { color: repeatOffenders > 0 ? RED : TEXT }]}>
                  {repeatOffenders}
                </Text>
              </View>
            </View>

            {/* Filter & Search Bar */}
            <View style={styles.filterBar}>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {(
                  [
                    ["all", `All (${allReports.length})`],
                    ["open", `Open (${openCount})`],
                    ["reviewed", `Reviewed (${reviewedCount})`],
                    ["dismissed", `Dismissed (${dismissedCount})`],
                  ] as const
                ).map(([key, label]) => {
                  const active = statusFilter === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setStatusFilter(key)}
                      style={[
                        styles.filterPill,
                        active && { borderColor: ORANGE, backgroundColor: "rgba(250,130,49,0.16)" },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "700", color: active ? ORANGE : MUTED }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.searchBox}>
                <Search size={14} color={MUTED} />
                <TextInput
                  value={reportSearch}
                  onChangeText={setReportSearch}
                  placeholder="Search user ID, @handle, or reason..."
                  placeholderTextColor={MUTED}
                  style={{ flex: 1, fontSize: 13, color: TEXT }}
                />
              </View>
            </View>

            {/* Report Rows */}
            <View style={{ gap: 10 }}>
              {filteredReports.length === 0 ? (
                <View style={styles.sectionCard}>
                  <Text style={{ fontSize: 14, color: MUTED, textAlign: "center", paddingVertical: 20 }}>
                    No reports matching this filter.
                  </Text>
                </View>
              ) : (
                filteredReports.map((r) => {
                  const prof = profMap.get(r.reported_user_id);
                  const totalForUser = countByUser.get(r.reported_user_id) ?? 1;
                  const severe = totalForUser >= 3;
                  return (
                    <View key={r.id} style={styles.reportCard}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text style={{ fontSize: 14.5, fontWeight: "800", color: TEXT }}>
                            @{prof?.username || "user"}
                          </Text>
                          <Text style={{ fontSize: 12, color: MUTED }}>
                            ID: {shortId(r.reported_user_id)}
                          </Text>
                          <View
                            style={[
                              styles.countBadge,
                              severe && { borderColor: "#7f1d1d", backgroundColor: "rgba(239,68,68,0.16)" },
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontWeight: "800", color: severe ? RED : ORANGE }}>
                              {totalForUser} {totalForUser === 1 ? "report" : "reports"}
                            </Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 11.5, color: MUTED, textTransform: "capitalize" }}>
                          {r.status} · {new Date(r.created_at).toLocaleDateString()}
                        </Text>
                      </View>

                      <Text style={{ fontSize: 13.5, color: "#e8dec8" }}>{r.reason}</Text>

                      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                        {r.status === "open" ? (
                          <>
                            <Pressable
                              onPress={() => void handleReportStatus(r.id, "reviewed")}
                              style={styles.actionBtn}
                            >
                              <Text style={styles.actionBtnText}>Mark Reviewed</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => void handleReportStatus(r.id, "dismissed")}
                              style={styles.actionBtn}
                            >
                              <Text style={[styles.actionBtnText, { color: MUTED }]}>Dismiss</Text>
                            </Pressable>
                          </>
                        ) : (
                          <Pressable
                            onPress={() => void handleReportStatus(r.id, "open")}
                            style={styles.actionBtn}
                          >
                            <Text style={[styles.actionBtnText, { color: ORANGE }]}>Reopen</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}

        <Text style={styles.footerNote}>
          Only super admins can view API guardrails and moderation reports.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f22",
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: TEXT },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginRight: "auto",
    marginLeft: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#423721",
    backgroundColor: "#1c1810",
  },
  adminBadgeText: { fontSize: 11, fontWeight: "700", color: GOLD },
  tabsRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f22",
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  tabBtnActive: {
    borderColor: ORANGE,
    backgroundColor: "rgba(250,130,49,0.14)",
  },
  tabText: { fontSize: 13, fontWeight: "700", color: MUTED },
  content: { padding: 16, gap: 14, maxWidth: 1040, width: "100%", alignSelf: "center" },
  kpiRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  kpiCard: {
    flex: 1,
    minWidth: 200,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  kpiLabel: { fontSize: 12, fontWeight: "600", color: MUTED },
  kpiValue: { fontSize: 24, fontWeight: "800", color: TEXT },
  kpiSub: { fontSize: 11.5, color: MUTED },
  sectionCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },
  sectionTitle: { fontSize: 15.5, fontWeight: "800", color: TEXT },
  sectionHint: { fontSize: 12.5, color: MUTED, lineHeight: 18 },
  providerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#22201e",
  },
  providerName: { fontSize: 13.5, fontWeight: "800", color: TEXT },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "#22201e",
    overflow: "hidden",
    marginTop: 4,
  },
  progressFill: { height: "100%", backgroundColor: ORANGE, borderRadius: 999 },
  providerSub: { fontSize: 11.5, color: MUTED },
  controlGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  controlField: { flex: 1, minWidth: 180, gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: MUTED },
  input: {
    backgroundColor: "#0a0a0c",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: TEXT,
    fontSize: 14,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  switchLabel: { fontSize: 13, color: TEXT, flex: 1, paddingRight: 12 },
  primaryBtn: {
    backgroundColor: ORANGE,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: "800", color: "#000000" },
  filterBar: { gap: 10 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  reportCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 15,
    gap: 8,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#423721",
    backgroundColor: "rgba(250,130,49,0.12)",
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#1b1b1e",
  },
  actionBtnText: { fontSize: 12, fontWeight: "700", color: TEXT },
  footerNote: { fontSize: 11.5, color: MUTED, textAlign: "center", marginTop: 8, marginBottom: 20 },
});
