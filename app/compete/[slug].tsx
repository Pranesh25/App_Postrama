import React, { useEffect } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Calendar, Trophy } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DoodleCountdown } from "@/components/compete/DoodleCountdown";
import { supabase } from "@/integrations/supabase/client";
import { isUuid } from "@/lib/seo";

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";
const MUTED = "#9e9890";

interface CompetitionDetailRow {
  id: string;
  slug: string | null;
  title: string;
  description: string;
  competition_type: string;
  hashtags: string[];
  prize_minor: number;
  start_date: string;
  end_date: string;
  rules: string | null;
  published_at: string | null;
}

function prizeLabel(minor: number): string {
  if (!minor) return "Free entry";
  return `INR ${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export default function CompetitionDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  const { data: competition, isLoading } = useQuery({
    queryKey: ["competition-detail", slug],
    queryFn: async (): Promise<CompetitionDetailRow | null> => {
      if (!supabase || !slug) return null;
      const lookupCol = isUuid(slug) ? "id" : "slug";
      const { data, error } = await supabase
        .from("competitions")
        .select(
          "id, slug, title, description, competition_type, hashtags, prize_minor, start_date, end_date, rules, published_at"
        )
        .eq(lookupCol, slug)
        .not("published_at", "is", null)
        .maybeSingle();
      if (error) return null;
      return data as CompetitionDetailRow | null;
    },
    enabled: Boolean(slug),
  });

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && competition?.title) {
      document.title = `${competition.title} — Compete | Postrama`;
    }
  }, [competition?.title]);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/compete");
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={ORANGE} />
        </View>
      </SafeAreaView>
    );
  }

  if (!competition) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.iconBtn}>
            <ArrowLeft size={20} color={ORANGE} />
          </Pressable>
          <Text style={styles.headerTitle}>Competition</Text>
        </View>
        <View style={styles.centered}>
          <Text style={{ color: TEXT, fontSize: 16, fontWeight: "700" }}>
            Competition not found
          </Text>
          <Pressable onPress={() => router.replace("/compete")} style={styles.ctaBtn}>
            <Text style={styles.ctaBtnText}>View all competitions</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const endDate = new Date(competition.end_date);
  const startDate = new Date(competition.start_date);
  const isOngoing = endDate.getTime() > Date.now();

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={handleBack} style={styles.iconBtn}>
          <ArrowLeft size={20} color={ORANGE} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {competition.title}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <View style={styles.typeBadge}>
              <Trophy size={13} color={GOLD} />
              <Text style={styles.typeBadgeText}>
                {competition.competition_type || "Competition"}
              </Text>
            </View>
            <Text style={styles.prizeText}>{prizeLabel(competition.prize_minor)}</Text>
          </View>

          <Text style={styles.title}>{competition.title}</Text>
          <Text style={styles.description}>{competition.description}</Text>

          <View style={styles.metaRow}>
            <Calendar size={14} color={MUTED} />
            <Text style={styles.metaText}>
              {startDate.toLocaleDateString()} – {endDate.toLocaleDateString()}
            </Text>
          </View>

          {isOngoing && (
            <View style={{ marginTop: 12 }}>
              <DoodleCountdown
                startDate={competition.start_date}
                endDate={competition.end_date}
              />
            </View>
          )}

          {competition.hashtags?.length > 0 && (
            <View style={styles.tagsRow}>
              {competition.hashtags.map((tag) => {
                const clean = tag.replace(/^#/, "");
                return (
                  <Pressable
                    key={tag}
                    onPress={() => router.push(`/hashtag/${encodeURIComponent(clean)}`)}
                    style={styles.tagChip}
                  >
                    <Text style={styles.tagChipText}>#{clean}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {competition.rules ? (
            <View style={styles.rulesBox}>
              <Text style={styles.rulesHeading}>Rules</Text>
              <Text style={styles.rulesText}>{competition.rules}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => router.push("/compete")}
            style={styles.ctaBtn}
          >
            <Text style={styles.ctaBtnText}>
              {isOngoing ? "Join on Compete page" : "View results on Compete page"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#22201e",
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#161514",
  },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: "700", color: TEXT },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  content: { padding: 16, maxWidth: 720, width: "100%", alignSelf: "center" },
  card: {
    backgroundColor: "#11100f",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#2a2724",
    padding: 20,
    gap: 12,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#423721",
    backgroundColor: "#1c1810",
  },
  typeBadgeText: { fontSize: 12, fontWeight: "700", color: GOLD, textTransform: "capitalize" },
  prizeText: { fontSize: 13, fontWeight: "700", color: ORANGE },
  title: { fontSize: 24, fontWeight: "800", color: TEXT, lineHeight: 30 },
  description: { fontSize: 15, color: "#d6d0c6", lineHeight: 23 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaText: { fontSize: 13, color: MUTED },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#1b1a18",
    borderWidth: 1,
    borderColor: "#2f2c28",
  },
  tagChipText: { fontSize: 12, fontWeight: "600", color: ORANGE },
  rulesBox: {
    marginTop: 6,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#181715",
    borderWidth: 1,
    borderColor: "#2c2926",
    gap: 6,
  },
  rulesHeading: { fontSize: 13, fontWeight: "700", color: TEXT },
  rulesText: { fontSize: 13, color: MUTED, lineHeight: 20 },
  ctaBtn: {
    marginTop: 8,
    backgroundColor: ORANGE,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
  },
  ctaBtnText: { fontSize: 14, fontWeight: "800", color: "#000000" },
});
