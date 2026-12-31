import React from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/integrations/supabase/client";

const BG = "#0d0d0d";
const CREAM = "#f0d78c";
const GOLD = "#c9a84c";
const TEXT = "#e8e2d0";
const MUTED = "#a8a29e";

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
    body: "Meaningful interactions and premium group memberships — not meaningless likes.",
  },
  {
    n: "04",
    title: "Your space, your rules.",
    body: "Manage your rooms directly with your members. No ads. No brand pressure.",
  },
  {
    n: "05",
    title: "No virality pressure.",
    body: "You don't have to chase trends to be seen or heard.",
  },
  {
    n: "06",
    title: "Go live when it matters.",
    body: "Broadcast because you want to talk — not because an algorithm demands it.",
  },
] as const;

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function LandingScreen() {
  const { data: stats } = useQuery({
    queryKey: ["landing-live-counts"],
    queryFn: async () => {
      if (!supabase) return { members: 0, posts: 0, streams: 0 };
      const [m, p, s] = await Promise.all([
        supabase.from("public_profiles").select("id", { count: "exact", head: true }),
        supabase.from("posts").select("id", { count: "exact", head: true }),
        supabase.from("live_streams").select("id", { count: "exact", head: true }),
      ]);
      return {
        members: m.count ?? 0,
        posts: p.count ?? 0,
        streams: s.count ?? 0,
      };
    },
    staleTime: 1000 * 60 * 5,
  });

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      {/* Sticky editorial header */}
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
            style={({ pressed }) => [styles.goldBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.goldBtnText}>Get started</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowLine} />
            <Text style={styles.eyebrow}>
              A CURATED SOCIAL PAPER & COMMUNITY PLATFORM
            </Text>
          </View>

          <Text style={styles.heroTitle}>
            Your voice{"\n"}matters more{"\n"}than the{" "}
            <Text style={{ color: GOLD }}>algorithm.</Text>
          </Text>

          <View style={styles.heroRule} />

          <Text style={styles.heroBody}>
            Postrama brings together long-form reads, live streams, and real
            discussions in one calm, creator-first space. Write, broadcast, and
            build communities — without the noise.
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => router.push("/auth")}
              style={({ pressed }) => [styles.goldCta, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.goldCtaText}>Start writing</Text>
              <ArrowUpRight size={16} color={BG} />
            </Pressable>

            <Pressable
              onPress={() => router.push("/about")}
              style={({ pressed }) => [styles.manifestoBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.manifestoText}>Read the manifesto</Text>
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            <Text style={styles.statText}>
              · {fmt(stats?.members ?? 0)} members
            </Text>
            <Text style={styles.statText}>
              · {fmt(stats?.posts ?? 0)} posts
            </Text>
            <Text style={styles.statText}>
              · {fmt(stats?.streams ?? 0)} streams
            </Text>
          </View>
        </View>

        {/* Principles */}
        <View style={styles.section}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowLine} />
            <Text style={styles.eyebrow}>PRINCIPLES</Text>
          </View>
          <Text style={styles.sectionHeading}>Built differently, on purpose.</Text>

          <View style={styles.principlesList}>
            {PRINCIPLES.map((item) => (
              <View key={item.n} style={styles.principleRow}>
                <Text style={styles.principleNum}>{item.n}</Text>
                <View style={styles.principleCopy}>
                  <Text style={styles.principleTitle}>{item.title}</Text>
                  <Text style={styles.principleBody}>{item.body}</Text>
                </View>
                <ArrowUpRight size={18} color="rgba(201,168,76,0.55)" />
              </View>
            ))}
          </View>
        </View>

        {/* Blog Banner */}
        <View style={styles.blogBanner}>
          <View style={styles.blogCopy}>
            <Text style={styles.eyebrow}>FROM THE PAPER</Text>
            <Text style={styles.blogHeading}>Read our blog.</Text>
          </View>
          <Pressable
            onPress={() => router.push("/blog")}
            style={({ pressed }) => [styles.outlineGoldBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.outlineGoldText}>Browse articles</Text>
            <ArrowUpRight size={15} color={GOLD} />
          </Pressable>
        </View>

        {/* Final Invitation */}
        <View style={styles.inviteCard}>
          <Text style={styles.eyebrow}>THE INVITATION</Text>
          <Text style={styles.inviteTitle}>Ready to join the paper?</Text>
          <Text style={styles.inviteBody}>
            Create your account and start connecting with a growing community of
            members and groups.
          </Text>
          <Pressable
            onPress={() => router.push("/auth")}
            style={({ pressed }) => [styles.goldCta, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.goldCtaText}>Get started for free</Text>
            <ArrowUpRight size={16} color={BG} />
          </Pressable>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerGrid}>
            <View style={styles.footerCol}>
              <View style={styles.brandRow}>
                <View style={styles.brandCircleSm}>
                  <Text style={styles.brandLetterSm}>P</Text>
                </View>
                <Text style={styles.brandName}>Postrama</Text>
              </View>
              <Text style={styles.footerText}>
                Connect, Share, Go Live. Your all-in-one social platform.
              </Text>
            </View>

            <View style={styles.footerCol}>
              <Text style={styles.footerLabel}>QUICK LINKS</Text>
              <FooterLink label="Read our Blog" href="/blog" />
              <FooterLink label="About Us" href="/about" />
              <FooterLink label="Contact Us" href="/contact" />
              <FooterLink label="Compete" href="/compete" />
            </View>

            <View style={styles.footerCol}>
              <Text style={styles.footerLabel}>POLICIES</Text>
              <FooterLink label="Terms & Conditions" href="/terms" />
              <FooterLink label="Privacy Policy" href="/privacy" />
              <FooterLink label="Community Guidelines" href="/guidelines" />
            </View>

            <View style={styles.footerCol}>
              <Text style={styles.footerLabel}>SUPPORT</Text>
              <Text style={styles.footerText}>Need help? Reach out to us at</Text>
              <Text
                style={styles.emailLink}
                onPress={() => Linking.openURL("mailto:support@postrama.com")}
              >
                support@postrama.com
              </Text>
            </View>
          </View>

          <View style={styles.footerBottom}>
            <Text style={styles.footerText}>© 2026 Postrama. All rights reserved.</Text>
            <Text style={styles.footerText}>
              Email:{" "}
              <Text
                style={styles.emailLink}
                onPress={() => Linking.openURL("mailto:support@postrama.com")}
              >
                support@postrama.com
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function FooterLink({ label, href }: { label: string; href: Href }) {
  return (
    <Pressable onPress={() => router.push(href)}>
      <Text style={styles.footerLink}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(201,168,76,0.18)",
    backgroundColor: BG,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(201,168,76,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandCircleSm: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(201,168,76,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandLetter: { fontSize: 18, fontStyle: "italic", fontWeight: "700", color: CREAM },
  brandLetterSm: { fontSize: 15, fontStyle: "italic", fontWeight: "700", color: CREAM },
  brandName: { fontSize: 20, fontStyle: "italic", fontWeight: "700", color: CREAM },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  ghostBtn: { paddingHorizontal: 14, paddingVertical: 8 },
  ghostBtnText: { fontSize: 14, color: TEXT, fontWeight: "500" },
  goldBtn: {
    backgroundColor: GOLD,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  goldBtnText: { fontSize: 13.5, fontWeight: "700", color: BG },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 24,
    maxWidth: 1024,
    width: "100%",
    alignSelf: "center",
    gap: 56,
  },
  hero: { gap: 18 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  eyebrowLine: { width: 28, height: 1, backgroundColor: "rgba(201,168,76,0.6)" },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 2.2,
    color: "rgba(201,168,76,0.8)",
    fontWeight: "600",
  },
  heroTitle: {
    fontSize: 48,
    lineHeight: 50,
    fontWeight: "700",
    fontStyle: "italic",
    color: CREAM,
    letterSpacing: -1,
  },
  heroRule: { width: 84, height: 1, backgroundColor: "rgba(201,168,76,0.55)" },
  heroBody: { fontSize: 16.5, lineHeight: 26, color: MUTED, maxWidth: 580 },
  heroActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 14,
    marginTop: 6,
  },
  goldCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: GOLD,
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 13,
  },
  goldCtaText: { fontSize: 14.5, fontWeight: "700", color: BG },
  manifestoBtn: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: GOLD,
  },
  manifestoText: { fontSize: 14.5, color: TEXT, fontWeight: "500" },
  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginTop: 8,
  },
  statText: {
    fontSize: 11,
    letterSpacing: 2,
    color: "rgba(201,168,76,0.7)",
    textTransform: "uppercase",
  },
  section: { gap: 16 },
  sectionHeading: {
    fontSize: 34,
    fontStyle: "italic",
    fontWeight: "700",
    color: CREAM,
  },
  principlesList: {
    borderTopWidth: 1,
    borderColor: "rgba(201,168,76,0.2)",
  },
  principleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 18,
    paddingVertical: 22,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(201,168,76,0.2)",
  },
  principleNum: {
    fontSize: 28,
    fontStyle: "italic",
    fontWeight: "700",
    color: GOLD,
    minWidth: 48,
  },
  principleCopy: { flex: 1, gap: 4 },
  principleTitle: {
    fontSize: 21,
    fontStyle: "italic",
    fontWeight: "700",
    color: CREAM,
  },
  principleBody: { fontSize: 14.5, lineHeight: 22, color: MUTED },
  blogBanner: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(201,168,76,0.25)",
    paddingVertical: 32,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 18,
  },
  blogCopy: { gap: 4 },
  blogHeading: {
    fontSize: 30,
    fontStyle: "italic",
    fontWeight: "700",
    color: CREAM,
  },
  outlineGoldBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(201,168,76,0.55)",
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  outlineGoldText: { fontSize: 14, fontWeight: "600", color: GOLD },
  inviteCard: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(201,168,76,0.45)",
    backgroundColor: "#141414",
    borderRadius: 20,
    paddingVertical: 44,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 14,
  },
  inviteTitle: {
    fontSize: 34,
    fontStyle: "italic",
    fontWeight: "700",
    color: CREAM,
    textAlign: "center",
  },
  inviteBody: {
    fontSize: 15.5,
    lineHeight: 24,
    color: MUTED,
    textAlign: "center",
    maxWidth: 480,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "rgba(201,168,76,0.18)",
    paddingTop: 32,
    gap: 24,
  },
  footerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 28,
    justifyContent: "space-between",
  },
  footerCol: { minWidth: 180, gap: 8 },
  footerLabel: {
    fontSize: 11,
    letterSpacing: 2,
    color: "rgba(201,168,76,0.75)",
    fontWeight: "700",
  },
  footerText: { fontSize: 13.5, lineHeight: 20, color: MUTED },
  footerLink: { fontSize: 13.5, color: MUTED, paddingVertical: 2 },
  emailLink: { color: GOLD, textDecorationLine: "underline" },
  footerBottom: {
    borderTopWidth: 1,
    borderTopColor: "rgba(201,168,76,0.12)",
    paddingTop: 18,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
});
