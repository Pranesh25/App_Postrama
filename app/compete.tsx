import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Calendar, CheckCircle2, Trophy } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/AuthProvider";

const ORANGE = "#fa8231";
const TEXT = "#f5f0e6";
const MUTED = "#a39d94";

const COMPETE_CONSENT =
  "By participating or posting with a competition hashtag, you agree to the published rules. Your name and account email are saved to run the competition and contact winners. Entry is free. Participation and tracking data are deleted 30 days after closing once payouts are settled; results and payout records are retained.";

interface CompetitionRow {
  id: string;
  title: string;
  description: string;
  competition_type: string;
  hashtags: string[];
  prize_minor: number;
  start_date: string;
  end_date: string;
  published_at: string | null;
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
  const [tab, setTab] = useState<"ongoing" | "results">("ongoing");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);

  const { data: competitions = [], isLoading, error } = useQuery({
    queryKey: ["competitions-list", tab],
    queryFn: async () => {
      const db = requireClient();
      let q = db
        .from("competitions")
        .select("*")
        .order("start_date", { ascending: false });
      q = tab === "results" ? q.not("published_at", "is", null) : q.is("published_at", null);
      const { data, error: qErr } = await q;
      if (qErr) throw qErr;
      return (data ?? []) as CompetitionRow[];
    },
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
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setTab("ongoing")}
            style={[styles.tabBtn, tab === "ongoing" && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === "ongoing" && styles.tabTextActive]}>
              Ongoing
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab("results")}
            style={[styles.tabBtn, tab === "results" && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === "results" && styles.tabTextActive]}>
              Weekly results
            </Text>
          </Pressable>
        </View>

        {isLoading ? (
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
                    joined ? (
                      <View style={styles.joinedBadge}>
                        <CheckCircle2 size={15} color="#10b981" />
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
                    )
                  ) : result?.summary ? (
                    <Text style={styles.cardDesc}>{result.summary}</Text>
                  ) : null}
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
                onPress={confirmJoin}
                style={[styles.joinBtn, { flex: 1 }]}
              >
                {joinBusy ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.joinBtnText}>Agree and participate</Text>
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
  root: { flex: 1, backgroundColor: "#0b0b0c" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  backText: { fontSize: 14, fontWeight: "600", color: MUTED },
  signInBtn: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  signInText: { fontSize: 13, fontWeight: "600", color: TEXT },
  scroll: { flex: 1 },
  content: {
    maxWidth: 896,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 32,
    paddingBottom: 60,
    gap: 24,
  },
  hero: { gap: 10 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  eyebrowLine: { width: 32, height: 1, backgroundColor: ORANGE },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2.5,
    color: ORANGE,
  },
  h1: {
    fontSize: 52,
    fontWeight: "800",
    fontStyle: "italic",
    color: ORANGE,
    letterSpacing: -1,
  },
  tabs: {
    flexDirection: "row",
    gap: 24,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.12)",
  },
  tabBtn: {
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabActive: { borderBottomColor: ORANGE },
  tabText: { fontSize: 15, fontWeight: "600", color: MUTED },
  tabTextActive: { color: TEXT },
  emptyBox: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingVertical: 64,
    alignItems: "center",
    gap: 12,
  },
  emptyTitle: { fontSize: 22, fontWeight: "700", color: TEXT, textAlign: "center" },
  emptySub: { fontSize: 14, color: MUTED },
  list: { gap: 16 },
  card: {
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    padding: 20,
    gap: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  typeBadge: {
    backgroundColor: "rgba(250,130,49,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  typeBadgeText: { fontSize: 11, fontWeight: "700", color: ORANGE },
  prizeText: { fontSize: 13, fontWeight: "700", color: "#f0d78c" },
  cardTitle: { fontSize: 20, fontWeight: "700", color: TEXT },
  cardDesc: { fontSize: 14.5, lineHeight: 22, color: MUTED },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dateText: { fontSize: 12.5, color: MUTED },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tagPill: {
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: { fontSize: 11.5, color: TEXT },
  joinedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  joinedText: { fontSize: 13, fontWeight: "700", color: "#10b981" },
  joinBtn: {
    marginTop: 4,
    backgroundColor: ORANGE,
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  joinBtnText: { fontSize: 13.5, fontWeight: "700", color: "#ffffff" },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    paddingTop: 20,
    gap: 10,
  },
  consent: { fontSize: 12, lineHeight: 19, color: MUTED },
  footerLinks: { flexDirection: "row", gap: 16 },
  footerLink: {
    fontSize: 12.5,
    fontWeight: "600",
    color: TEXT,
    textDecorationLine: "underline",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    maxWidth: 420,
    width: "100%",
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 20,
    padding: 22,
    gap: 14,
  },
  modalTitle: { fontSize: 19, fontWeight: "700", color: TEXT },
  modalBody: { fontSize: 13.5, lineHeight: 21, color: MUTED },
  modalActions: { flexDirection: "row", gap: 10, alignItems: "center" },
  cancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  cancelText: { fontSize: 13.5, fontWeight: "600", color: TEXT },
});
