import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  Eye,
  MessageCircle,
  Trophy,
  Users,
  Video,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { supabase } from "@/integrations/supabase/client";

const BG = "#000000";
const CARD = "#131315";
const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const CREAM = "#f5f0e6";
const MUTED = "#9e9890";
const BORDER = "#2e2c2a";
const GREEN = "#10b981";

const VISIT_KEY_STORAGE = "postrama_visitor_key";

const PRINCIPLES = [
  {
    n: "01",
    title: "Conversations that matter.",
    body: "Share ideas without fighting for attention. Real discussions over empty reach.",
  },
  {
    n: "02",
    title: "Communities, not followers.",
    body: "Build small spaces with people who actually care about what you say.",
  },
  {
    n: "03",
    title: "Engagement, not vanity.",
    body: "Meaningful threads, blogs, and creator rooms — not chasing meaningless metrics.",
  },
  {
    n: "04",
    title: "Speak your language.",
    body: "Chat across 30+ Indian and global languages with built-in instant translation.",
  },
  {
    n: "05",
    title: "No virality pressure.",
    body: "You don't have to chase trends or algorithms just to be seen or heard.",
  },
  {
    n: "06",
    title: "Compete & create.",
    body: "Join free community competitions, publish blogs, and share videos with your crew.",
  },
] as const;

const EXPLORE_PILLS: { label: string; path: Href; icon: "feed" | "blog" | "video" | "compete" | "comm" }[] = [
  { label: "Feed", path: "/feed", icon: "feed" },
  { label: "Blog", path: "/blog", icon: "blog" },
  { label: "Videos", path: "/video" as Href, icon: "video" },
  { label: "Compete", path: "/compete", icon: "compete" },
  { label: "Communities", path: "/communities", icon: "comm" },
];

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function getOrCreateVisitorKey(): string {
  if (Platform.OS === "web" && typeof localStorage !== "undefined") {
    let key = localStorage.getItem(VISIT_KEY_STORAGE);
    if (!key || key.length < 12) {
      key = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VISIT_KEY_STORAGE, key);
    }
    return key;
  }
  return `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

const zineShadow =
  Platform.OS === "web"
    ? ({ boxShadow: "4px 4px 0px rgba(200,163,75,0.28)" } as Record<string, unknown>)
    : {};

const orangeShadow =
  Platform.OS === "web"
    ? ({ boxShadow: "3px 3px 0px #f5f0e6" } as Record<string, unknown>)
    : {};

export default function LandingScreen() {
  const [visitCount, setVisitCount] = useState<number | null>(null);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Postrama — Your voice matters more than the algorithm.";
    }
  }, []);

  // Record 1 real deduplicated visit per browser/day via Postgres RPC
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const key = getOrCreateVisitorKey();
    (supabase as any)
      .rpc("record_site_visit", { p_session_key: key })
      .then(({ data }: { data: number | null }) => {
        if (active && typeof data === "number") {
          setVisitCount(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const { data: stats } = useQuery({
    queryKey: ["landing-live-counts-v2"],
    queryFn: async () => {
      if (!supabase) return { members: 0, posts: 0, communities: 0, blogs: 0, visits: 0 };
      const [m, p, c, b, v] = await Promise.all([
        supabase.from("public_profiles").select("id", { count: "exact", head: true }),
        supabase.from("posts").select("id", { count: "exact", head: true }),
        supabase
          .from("communities")
          .select("id", { count: "exact", head: true })
          .eq("visibility", "public"),
        supabase
          .from("articles")
          .select("id", { count: "exact", head: true })
          .eq("status", "published"),
        (supabase as any).from("site_stats").select("value").eq("key", "total_visits").maybeSingle(),
      ]);
      return {
        members: m.count ?? 0,
        posts: p.count ?? 0,
        communities: c.count ?? 0,
        blogs: b.count ?? 0,
        visits: Number(v?.data?.value ?? 0),
      };
    },
    staleTime: 1000 * 60 * 5,
  });

  const liveVisits = visitCount ?? stats?.visits ?? 0;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      {/* Subtle full-screen hand-drawn chalk doodle background */}
      <View pointerEvents="none" style={styles.doodleBg}>
        <Svg width="100%" height="100%" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice">
          <Path d="M88 120 L94 102 L100 120 L118 126 L100 132 L94 150 L88 132 L70 126 Z" stroke={GOLD} strokeWidth={1.3} fill="none" />
          <Path d="M690 140 L696 118 L702 140 L724 146 L702 152 L696 174 L690 152 L668 146 Z" stroke={ORANGE} strokeWidth={1.3} fill="none" />
          <Path d="M620 420 L624 408 L628 420 L640 424 L628 428 L624 440 L620 428 L608 424 Z" stroke={GOLD} strokeWidth={1.2} fill="none" />
          <Path d="M120 640 L125 625 L130 640 L145 645 L130 650 L125 665 L120 650 L105 645 Z" stroke={MUTED} strokeWidth={1.1} fill="none" />
          <Path d="M660 820 L666 802 L672 820 L690 826 L672 832 L666 850 L660 832 L642 826 Z" stroke={GOLD} strokeWidth={1.2} fill="none" />
          <Path d="M40 310 C68 296 86 324 64 338 C52 346 74 368 96 356" stroke={MUTED} strokeWidth={1.2} fill="none" />
          <Path d="M710 580 C738 566 756 594 734 608 C722 616 744 638 766 626" stroke={GOLD} strokeWidth={1.2} fill="none" />
          <Circle cx={420} cy={90} r={4} stroke={GOLD} strokeWidth={1.2} fill="none" />
          <Circle cx={190} cy={460} r={3.5} stroke={ORANGE} strokeWidth={1.2} fill="none" />
          <Circle cx={540} cy={760} r={4} stroke={MUTED} strokeWidth={1.2} fill="none" />
        </Svg>
      </View>

      {/* Doodled Sticky Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.push("/")} style={styles.brandRow}>
          <View style={styles.brandCircle}>
            <Text style={styles.brandLetter}>P</Text>
          </View>
          <Text style={styles.brandName}>Postrama</Text>
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push("/auth")}
            style={({ pressed }) => [styles.ghostBtn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.ghostBtnText}>Sign In</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/auth")}
            style={({ pressed }) => [styles.orangeBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.orangeBtnText}>Get started</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>
              {fmt(liveVisits)} visits · Built in India, open to the world
            </Text>
          </View>

          <Text style={styles.heroTitle}>
            Your voice{"\n"}matters more{"\n"}than the{" "}
            <Text style={{ color: ORANGE }}>algorithm.</Text>
          </Text>

          {/* Hand-drawn wavy orange underline */}
          <View style={{ marginTop: -4, marginBottom: 18 }}>
            <Svg width={210} height={14} viewBox="0 0 210 14">
              <Path
                d="M2 9 C28 2, 54 14, 80 8 C106 2, 132 14, 158 8 C180 3, 196 10, 208 6"
                stroke={ORANGE}
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </View>

          <Text style={styles.heroBody}>
            A doodled, creator-first social zine for real discussions, long-form
            blogs, videos, competitions, and multilingual DMs — without ads or
            algorithm noise.
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => router.push("/auth")}
              style={({ pressed }) => [styles.orangeCta, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.orangeCtaText}>Start writing</Text>
              <ArrowUpRight size={16} color="#111111" />
            </Pressable>

            <Pressable
              onPress={() => router.push("/feed")}
              style={({ pressed }) => [styles.outlineCta, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.outlineCtaText}>Explore feed</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/about")}
              style={({ pressed }) => [styles.linkBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.linkBtnText}>Read manifesto →</Text>
            </Pressable>
          </View>
        </View>

        {/* Live Stats Strip (100% real Supabase counts) */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Eye size={16} color={ORANGE} />
            <Text style={styles.statNumber}>{fmt(liveVisits)}</Text>
            <Text style={styles.statLabel}>Total visits</Text>
          </View>
          <View style={styles.statCard}>
            <Users size={16} color={GOLD} />
            <Text style={styles.statNumber}>{fmt(stats?.members ?? 0)}</Text>
            <Text style={styles.statLabel}>Members</Text>
          </View>
          <View style={styles.statCard}>
            <MessageCircle size={16} color={ORANGE} />
            <Text style={styles.statNumber}>{fmt(stats?.posts ?? 0)}</Text>
            <Text style={styles.statLabel}>Posts & videos</Text>
          </View>
          <View style={styles.statCard}>
            <BookOpen size={16} color={GOLD} />
            <Text style={styles.statNumber}>
              {fmt((stats?.communities ?? 0) + (stats?.blogs ?? 0))}
            </Text>
            <Text style={styles.statLabel}>Communities & blogs</Text>
          </View>
        </View>

        {/* Quick Explore Pills */}
        <View style={styles.pillsRow}>
          {EXPLORE_PILLS.map((p) => (
            <Pressable
              key={p.label}
              onPress={() => router.push(p.path)}
              style={({ pressed }) => [styles.explorePill, pressed && { opacity: 0.8 }]}
            >
              {p.icon === "feed" ? <Compass size={14} color={ORANGE} /> : null}
              {p.icon === "blog" ? <BookOpen size={14} color={GOLD} /> : null}
              {p.icon === "video" ? <Video size={14} color={ORANGE} /> : null}
              {p.icon === "compete" ? <Trophy size={14} color={GOLD} /> : null}
              {p.icon === "comm" ? <Users size={14} color={ORANGE} /> : null}
              <Text style={styles.explorePillText}>{p.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Principles Grid */}
        <View style={styles.section}>
          <Text style={styles.eyebrow}>✦ PRINCIPLES</Text>
          <Text style={styles.sectionHeading}>Built differently, on purpose.</Text>

          <View style={styles.principlesGrid}>
            {PRINCIPLES.map((item) => (
              <View key={item.n} style={styles.principleCard}>
                <View style={styles.numBadge}>
                  <Text style={styles.numBadgeText}>{item.n}</Text>
                </View>
                <Text style={styles.principleTitle}>{item.title}</Text>
                <Text style={styles.principleBody}>{item.body}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Final Callout Card */}
        <View style={styles.ctaBanner}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.eyebrow}>✦ JOIN THE ZINE</Text>
            <Text style={styles.bannerTitle}>Ready to post something real?</Text>
            <Text style={styles.bannerSub}>
              Free forever for core writing, communities, blogs, videos, and translated chat.
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/auth")}
            style={({ pressed }) => [styles.orangeCta, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.orangeCtaText}>Create account</Text>
            <ArrowUpRight size={16} color="#111111" />
          </Pressable>
        </View>

        {/* Clean Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerBrand}>© 2027 Postrama</Text>
          <View style={styles.footerLinks}>
            {(
              [
                ["About", "/about"],
                ["Guidelines", "/guidelines"],
                ["Privacy", "/privacy"],
                ["Terms", "/terms"],
                ["Contact", "/contact"],
              ] as const
            ).map(([label, path]) => (
              <Pressable key={label} onPress={() => router.push(path as Href)}>
                <Text style={styles.footerLinkText}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, position: "relative" },
  doodleBg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.22,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f22",
    backgroundColor: "rgba(0,0,0,0.9)",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.6,
    borderColor: GOLD,
    backgroundColor: CARD,
    alignItems: "center",
    justifyContent: "center",
  },
  brandLetter: { fontSize: 17, fontWeight: "900", color: CREAM },
  brandName: { fontSize: 18, fontWeight: "800", color: CREAM, letterSpacing: -0.3 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  ghostBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
  },
  ghostBtnText: { fontSize: 13, fontWeight: "700", color: CREAM },
  orangeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: ORANGE,
    borderWidth: 1.4,
    borderColor: CREAM,
  },
  orangeBtnText: { fontSize: 13, fontWeight: "800", color: "#111111" },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 48,
    maxWidth: 960,
    width: "100%",
    alignSelf: "center",
    gap: 32,
  },
  hero: { gap: 12, alignItems: "flex-start" },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: GOLD,
    backgroundColor: CARD,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: GREEN },
  liveBadgeText: { fontSize: 12, fontWeight: "700", color: CREAM },
  heroTitle: {
    fontSize: 44,
    lineHeight: 48,
    fontWeight: "900",
    color: CREAM,
    letterSpacing: -1,
    marginTop: 4,
  },
  heroBody: {
    fontSize: 16,
    lineHeight: 25,
    color: "#d6d0c6",
    maxWidth: 580,
  },
  heroActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    marginTop: 8,
  },
  orangeCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: ORANGE,
    borderWidth: 1.6,
    borderColor: CREAM,
    ...orangeShadow,
  },
  orangeCtaText: { fontSize: 14, fontWeight: "800", color: "#111111" },
  outlineCta: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.4,
    borderColor: GOLD,
    backgroundColor: CARD,
  },
  outlineCtaText: { fontSize: 14, fontWeight: "700", color: CREAM },
  linkBtn: { paddingVertical: 8, paddingHorizontal: 4 },
  linkBtnText: { fontSize: 13.5, fontWeight: "700", color: GOLD },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: 145,
    backgroundColor: CARD,
    borderWidth: 1.4,
    borderColor: GOLD,
    borderRadius: 16,
    padding: 16,
    gap: 4,
    ...zineShadow,
  },
  statNumber: { fontSize: 28, fontWeight: "900", color: CREAM },
  statLabel: { fontSize: 12, fontWeight: "600", color: MUTED },
  pillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  explorePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  explorePillText: { fontSize: 13, fontWeight: "700", color: CREAM },
  section: { gap: 14 },
  eyebrow: { fontSize: 11.5, fontWeight: "800", color: GOLD, letterSpacing: 1.2 },
  sectionHeading: { fontSize: 28, fontWeight: "900", color: CREAM, letterSpacing: -0.5 },
  principlesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  principleCard: {
    flex: 1,
    minWidth: 250,
    backgroundColor: CARD,
    borderWidth: 1.4,
    borderColor: BORDER,
    borderRadius: 16,
    padding: 18,
    gap: 8,
    ...zineShadow,
  },
  numBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "rgba(250,130,49,0.14)",
    borderWidth: 1,
    borderColor: ORANGE,
  },
  numBadgeText: { fontSize: 11.5, fontWeight: "800", color: ORANGE },
  principleTitle: { fontSize: 16, fontWeight: "800", color: CREAM },
  principleBody: { fontSize: 13.5, lineHeight: 20, color: MUTED },
  ctaBanner: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    padding: 22,
    borderRadius: 20,
    borderWidth: 1.6,
    borderColor: GOLD,
    backgroundColor: CARD,
    ...zineShadow,
  },
  bannerTitle: { fontSize: 22, fontWeight: "900", color: CREAM },
  bannerSub: { fontSize: 13.5, color: MUTED, maxWidth: 480 },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: "#1f1f22",
  },
  footerBrand: { fontSize: 12.5, color: MUTED },
  footerLinks: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  footerLinkText: { fontSize: 12.5, fontWeight: "600", color: GOLD },
});
