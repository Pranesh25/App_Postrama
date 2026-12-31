import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  Trophy,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CompeteAdminTab } from "@/components/compete/CompeteAdminTab";
import { DoodleCountdown } from "@/components/compete/DoodleCountdown";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/AuthProvider";

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";
const MUTED = "#9e9890";

const COMPETE_CONSENT =
  "By participating or posting with a competition hashtag, you agree to the published rules. Your name and account email are saved to run the competition and contact winners. Entry is free. Participation and tracking data are deleted 30 days after closing once payouts are settled; results and payout records are retained.";

interface CompetitionRow {
  id: string;
  title: string;
  description: string;
  competition_type: string;
  hashtags: string[];
  prize_minor: number;
  prize_breakdown?: string | null;
  start_date: string;
  end_date: string;
  starts_at?: string | null;
  ends_at?: string | null;
  rules?: string | null;
  published_at: string | null;
  is_draft?: boolean;
}

interface ResultRow {
  competition_id: string;
  summary: string | null;
  ranking: {
    name: string;
    title: string;
    likes: number;
    comments: number;
    winner: boolean;
  }[];
  published_at: string;
}

function requireClient() {
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  return supabase;
}

function prizeLabel(minor: number): string {
  if (!minor) return "Free entry";
  return `INR ${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export default function CompeteScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [tab, setTab] = useState<"ongoing" | "results" | "admin">("ongoing");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [rulesModal, setRulesModal] = useState<CompetitionRow | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Compete — Postrama";
    }
  }, []);

  // Ask Supabase directly whether the signed-in user holds the super_admin role.
  // No email address or role list is ever shipped in the frontend bundle.
  const { data: isSuperAdmin = false } = useQuery({
    queryKey: ["is-super-admin", user?.id],
    queryFn: async () => {
      if (!supabase || !user?.id) return false;
      const { data, error } = await (supabase as any).rpc("is_super_admin");
      if (error) return false;
      return Boolean(data);
    },
    enabled: Boolean(isAuthenticated && user?.id),
    staleTime: 60_000,
  });

  // Safety guard: never allow staying on the admin tab if role is false
  useEffect(() => {
    if (tab === "admin" && !isSuperAdmin) {
      setTab("ongoing");
    }
  }, [tab, isSuperAdmin]);

  const { data: competitions = [], isLoading, error } = useQuery({
    queryKey: ["competitions-list", tab],
    queryFn: async () => {
      const db = requireClient();
      let q = (db as any)
        .from("competitions")
        .select("*")
        .eq("is_draft", false)
        .order("start_date", { ascending: false });
      q = tab === "results" ? q.not("published_at", "is", null) : q.is("published_at", null);
      const { data, error: qErr } = await q;
      if (qErr) throw qErr;
      return (data ?? []) as CompetitionRow[];
    },
    enabled: tab !== "admin",
  });

  const { data: results = [] } = useQuery({
    queryKey: ["competition-results"],
    queryFn: async () => {
      const db = requireClient();
      const { data } = await db.from("competition_results").select("*");
      return (data ?? []).map((r) => ({
        competition_id: r.competition_id,
        summary: r.summary,
        ranking: Array.isArray(r.ranking) ? (r.ranking as ResultRow["ranking"]) : [],
        published_at: r.published_at,
      }));
    },
    enabled: tab === "results",
  });

  const { data: myJoined = [] } = useQuery({
    queryKey: ["competition-joined", user?.id],
    queryFn: async () => {
      if (!user?.id) return [] as string[];
      const db = requireClient();
      const { data } = await db
        .from("competition_participants")
        .select("competition_id")
        .eq("user_id", user.id);
      return (data ?? []).map((r) => r.competition_id);
    },
    enabled: Boolean(user?.id),
  });

  const confirmJoin = async () => {
    if (!joiningId) return;
    if (!isAuthenticated || !user?.id) {
      setJoiningId(null);
      router.push({ pathname: "/auth", params: { next: "/compete" } });
      return;
    }
    setJoinBusy(true);
    try {
      const db = requireClient();
      await db.from("competition_participants").insert({
        competition_id: joiningId,
        user_id: user.id,
      });
      await queryClient.invalidateQueries({ queryKey: ["competition-joined"] });
      setJoiningId(null);
    } finally {
      setJoinBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      {/* Top header */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.backBtn}
        >
          <ArrowLeft size={18} color={ORANGE} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {!isAuthenticated ? (
          <Pressable
            onPress={() => router.push({ pathname: "/auth", params: { next: "/compete" } })}
            style={styles.signInBtn}
          >
            <Text style={styles.signInText}>Sign in</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowLine} />
            <Text style={styles.eyebrow}>POSTRAMA COMPETITIONS</Text>
          </View>
          <Text style={styles.h1}>Compete</Text>
          <View style={styles.doodleUnderline} />
        </View>

        {/* Tabs — Admin tab is completely absent for everyone except verified super_admin */}
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setTab("ongoing")}
            style={[styles.tabPill, tab === "ongoing" && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, tab === "ongoing" && styles.tabTextActive]}>
              Ongoing
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTab("results")}
            style={[styles.tabPill, tab === "results" && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, tab === "results" && styles.tabTextActive]}>
              Weekly results
            </Text>
          </Pressable>

          {isSuperAdmin ? (
            <Pressable
              onPress={() => setTab("admin")}
              style={[
                styles.tabPill,
                styles.adminTabPill,
                tab === "admin" && styles.adminTabPillActive,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: tab === "admin" ? "#000000" : GOLD },
                ]}
              >
                Admin
              </Text>
            </Pressable>
          ) : null}
        </View>

        {tab === "admin" && isSuperAdmin ? (
          <CompeteAdminTab />
        ) : isLoading ? (
          <ActivityIndicator color={ORANGE} style={{ paddingVertical: 64 }} />
        ) : error ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptySub}>Competitions could not be loaded.</Text>
          </View>
        ) : competitions.length === 0 ? (
          <View style={styles.emptyBox}>
            <Trophy size={40} color={ORANGE} />
            <Text style={styles.emptyTitle}>
              {tab === "results"
                ? "No results published yet."
                : "No ongoing competitions."}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {competitions.map((c) => {
              const joined = myJoined.includes(c.id);
              const result = results.find((r) => r.competition_id === c.id);
              return (
                <View key={c.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.typeBadge}>
                      <Text style={styles.typeBadgeText}>{c.competition_type}</Text>
                    </View>
                    <Text style={styles.prizeText}>{prizeLabel(c.prize_minor)}</Text>
                  </View>

                  <Text style={styles.cardTitle}>{c.title}</Text>
                  {c.description ? (
                    <Text style={styles.cardDesc}>{c.description}</Text>
                  ) : null}

                  {c.prize_breakdown ? (
                    <Text style={styles.breakdownText}>{c.prize_breakdown}</Text>
                  ) : null}

                  {tab === "ongoing" ? (
                    <DoodleCountdown
                      startDate={c.start_date}
                      endDate={c.end_date}
                      startsAt={c.starts_at}
                      endsAt={c.ends_at}
                    />
                  ) : null}

                  <View style={styles.dateRow}>
                    <Calendar size={13} color={MUTED} />
                    <Text style={styles.dateText}>
                      {c.start_date} – {c.end_date}
                    </Text>
                  </View>

                  {c.hashtags?.length > 0 ? (
                    <View style={styles.tagsRow}>
                      {c.hashtags.map((tag) => (
                        <View key={tag} style={styles.tagPill}>
                          <Text style={styles.tagText}>#{tag.replace(/^#/, "")}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {tab === "ongoing" ? (
                    <View style={styles.cardActions}>
                      {joined ? (
                        <View style={styles.joinedBadge}>
                          <CheckCircle2 size={15} color="#4ade80" />
                          <Text style={styles.joinedText}>Participating</Text>
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => setJoiningId(c.id)}
                          style={({ pressed }) => [
                            styles.joinBtn,
                            pressed && { opacity: 0.85 },
                          ]}
                        >
                          <Text style={styles.joinBtnText}>Participate</Text>
                        </Pressable>
                      )}

                      {c.rules ? (
                        <Pressable
                          onPress={() => setRulesModal(c)}
                          style={styles.rulesBtn}
                        >
                          <FileText size={13} color={TEXT} />
                          <Text style={styles.rulesBtnText}>Rules</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : (
                    <View style={{ gap: 8, marginTop: 4 }}>
                      {result?.summary ? (
                        <Text style={styles.cardDesc}>{result.summary}</Text>
                      ) : null}
                      {result?.ranking?.slice(0, 3).map((r, idx) => (
                        <View
                          key={`${c.id}-${idx}`}
                          style={[
                            styles.rankRow,
                            idx === 0 && { borderColor: GOLD },
                          ]}
                        >
                          <Text style={styles.rankMedal}>
                            {idx === 0 ? "1st" : idx === 1 ? "2nd" : "3rd"}
                          </Text>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rankName}>{r.name}</Text>
                            <Text style={styles.rankMeta}>
                              {r.likes} likes · {r.comments} comments
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Footer consent */}
        <View style={styles.footer}>
          <Text style={styles.consent}>{COMPETE_CONSENT}</Text>
          <View style={styles.footerLinks}>
            <Pressable onPress={() => router.push("/terms")}>
              <Text style={styles.footerLink}>Terms</Text>
            </Pressable>
            <Pressable onPress={() => router.push("/privacy")}>
              <Text style={styles.footerLink}>Privacy</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Rules modal */}
      <Modal
        visible={Boolean(rulesModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setRulesModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={styles.modalTitle}>Competition Rules</Text>
              <Pressable onPress={() => setRulesModal(null)}>
                <X size={18} color={MUTED} />
              </Pressable>
            </View>
            <Text style={{ fontSize: 13.5, fontWeight: "800", color: ORANGE }}>
              {rulesModal?.title}
            </Text>
            <Text style={styles.modalBody}>{rulesModal?.rules}</Text>
            <Pressable onPress={() => setRulesModal(null)} style={styles.joinBtn}>
              <Text style={styles.joinBtnText}>Got it</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Join confirmation modal */}
      <Modal
        visible={Boolean(joiningId)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!joinBusy) setJoiningId(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Join this competition?</Text>
            <Text style={styles.modalBody}>{COMPETE_CONSENT}</Text>
            <View style={styles.modalActions}>
              <Pressable
                disabled={joinBusy}
                onPress={() => setJoiningId(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={joinBusy}
                onPress={() => void confirmJoin()}
                style={[styles.joinBtn, { flex: 1 }]}
              >
                {joinBusy ? (
                  <ActivityIndicator size="small" color="#000000" />
                ) : (
                  <Text style={styles.joinBtnText}>Agree & participate</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000000" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f22",
  },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  backText: { fontSize: 14, fontWeight: "700", color: MUTED },
  signInBtn: {
    borderWidth: 1,
    borderColor: "#2e2c2a",
    backgroundColor: "#131315",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  signInText: { fontSize: 13, fontWeight: "700", color: TEXT },
  scroll: { flex: 1 },
  content: {
    maxWidth: 896,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingTop: 26,
    paddingBottom: 60,
    gap: 20,
  },
  hero: { gap: 6 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  eyebrowLine: { width: 28, height: 1.5, backgroundColor: ORANGE },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 2.2,
    color: ORANGE,
  },
  h1: {
    fontSize: 44,
    fontWeight: "900",
    fontStyle: "italic",
    color: TEXT,
    letterSpacing: -1,
  },
  doodleUnderline: {
    width: 118,
    height: 4,
    borderRadius: 99,
    backgroundColor: ORANGE,
  },
  tabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "#131315",
    borderWidth: 1.2,
    borderColor: "#2e2c2a",
  },
  tabPillActive: {
    backgroundColor: ORANGE,
    borderColor: ORANGE,
  },
  adminTabPill: {
    borderColor: "rgba(200,163,75,0.65)",
  },
  adminTabPillActive: {
    backgroundColor: GOLD,
    borderColor: GOLD,
  },
  tabText: { fontSize: 13.5, fontWeight: "800", color: MUTED },
  tabTextActive: { color: "#000000" },
  emptyBox: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#1f1f22",
    paddingVertical: 64,
    alignItems: "center",
    gap: 12,
  },
  emptyTitle: { fontSize: 20, fontWeight: "800", color: TEXT, textAlign: "center" },
  emptySub: { fontSize: 14, color: MUTED },
  list: { gap: 14 },
  card: {
    backgroundColor: "#131315",
    borderWidth: 1.3,
    borderColor: "#2e2c2a",
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  typeBadge: {
    backgroundColor: "rgba(250,130,49,0.16)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  typeBadgeText: { fontSize: 11, fontWeight: "800", color: ORANGE },
  prizeText: { fontSize: 13, fontWeight: "900", color: GOLD },
  cardTitle: { fontSize: 20, fontWeight: "900", color: TEXT },
  cardDesc: { fontSize: 14, lineHeight: 21, color: MUTED },
  breakdownText: { fontSize: 12.5, fontWeight: "700", color: "#e5d5a7" },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dateText: { fontSize: 12.5, color: MUTED },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tagPill: {
    backgroundColor: "#0a0a0b",
    borderWidth: 1,
    borderColor: "#2e2c2a",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: { fontSize: 11.5, fontWeight: "700", color: GOLD },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  joinedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  joinedText: { fontSize: 13, fontWeight: "800", color: "#4ade80" },
  joinBtn: {
    backgroundColor: ORANGE,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  joinBtnText: { fontSize: 13, fontWeight: "900", color: "#000000" },
  rulesBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0a0a0b",
    borderWidth: 1.2,
    borderColor: "#2e2c2a",
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  rulesBtnText: { fontSize: 12.5, fontWeight: "700", color: TEXT },
  rankRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#0a0a0b",
    borderWidth: 1,
    borderColor: "#242321",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  rankMedal: { fontSize: 12, fontWeight: "900", color: GOLD, width: 28 },
  rankName: { fontSize: 13.5, fontWeight: "800", color: TEXT },
  rankMeta: { fontSize: 11.5, color: MUTED },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#1f1f22",
    paddingTop: 20,
    gap: 10,
  },
  consent: { fontSize: 12, lineHeight: 19, color: MUTED },
  footerLinks: { flexDirection: "row", gap: 16 },
  footerLink: {
    fontSize: 12.5,
    fontWeight: "700",
    color: TEXT,
    textDecorationLine: "underline",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    maxWidth: 420,
    width: "100%",
    backgroundColor: "#131315",
    borderWidth: 1.3,
    borderColor: "#2e2c2a",
    borderRadius: 20,
    padding: 22,
    gap: 14,
  },
  modalTitle: { fontSize: 19, fontWeight: "900", color: TEXT },
  modalBody: { fontSize: 13.5, lineHeight: 21, color: MUTED },
  modalActions: { flexDirection: "row", gap: 10, alignItems: "center" },
  cancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2e2c2a",
  },
  cancelText: { fontSize: 13, fontWeight: "700", color: TEXT },
});
