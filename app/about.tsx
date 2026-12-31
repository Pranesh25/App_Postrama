import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Heart, Users, Video, Zap } from "lucide-react-native";
import {
  LegalPageShell,
  LegalParagraph,
  LegalSection,
} from "@/components/legal/LegalPageShell";

const ORANGE = "#fa8231";
const TEXT = "#f5f0e6";
const MUTED = "#a39d94";

const FEATURES = [
  {
    icon: Users,
    title: "Social Networking",
    desc: "Connect with friends, follow creators, and build your community through posts, comments, and direct messages.",
  },
  {
    icon: Video,
    title: "Live Streaming",
    desc: "Go live instantly and engage with your audience in real-time. Share moments as they happen.",
  },
  {
    icon: Zap,
    title: "Community Amplification",
    desc: "Boost your favorite public spaces using built-in visibility tools. Help great community conversations reach a broader audience through high-engagement feature unlocks.",
  },
  {
    icon: Heart,
    title: "Communities",
    desc: "Join or create communities around your interests. Find your tribe and engage with passionate people.",
  },
] as const;

const VALUES = [
  {
    title: "Authenticity",
    desc: "We encourage genuine expression and real connections.",
  },
  {
    title: "Community Driven",
    desc: "Our features are shaped by the needs and feedback of our community.",
  },
  {
    title: "Privacy & Safety",
    desc: "We prioritize user privacy and maintain a safe environment for everyone.",
  },
] as const;

export default function AboutScreen() {
  return (
    <LegalPageShell>
      <View style={styles.hero}>
        <Text style={styles.h1}>About Postrama</Text>
        <Text style={styles.heroSub}>
          Connecting people through meaningful content and real-time interactions
        </Text>
      </View>

      <LegalSection title="Our Mission">
        <LegalParagraph>
          Postrama is a social networking and community platform that enables
          users to create posts, participate in discussions, and build
          communities. Users may subscribe to premium tiers, join paid group
          memberships, or purchase account feature upgrades to unlock enhanced
          profile tools, analytics, and community capabilities. All purchases
          activate features on the purchasing account only and are
          non-transferable. Postrama does not host virtual currencies and does
          not facilitate peer-to-peer transfers of value between users. Postrama
          prohibits adult content, gambling, financial services, illegal goods,
          and other restricted activities.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="Core Features">
        <LegalParagraph>
          The platform combines the following capabilities:
        </LegalParagraph>
        <View style={styles.grid}>
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <View key={title} style={styles.featureCard}>
              <View style={styles.iconBox}>
                <Icon size={20} color={ORANGE} />
              </View>
              <Text style={styles.cardTitle}>{title}</Text>
              <Text style={styles.cardDesc}>{desc}</Text>
            </View>
          ))}
        </View>
      </LegalSection>

      <LegalSection title="Our Values">
        <View style={styles.valuesList}>
          {VALUES.map((v) => (
            <View key={v.title} style={styles.valueCard}>
              <Text style={styles.valueTitle}>{v.title}</Text>
              <Text style={styles.cardDesc}>{v.desc}</Text>
            </View>
          ))}
        </View>
      </LegalSection>

      <View style={styles.cta}>
        <Text style={styles.ctaTitle}>Join Our Community</Text>
        <Text style={styles.ctaSub}>
          Ready to be part of something special? Join thousands of users who are
          already connecting, creating, and growing on Postrama.
        </Text>
        <Pressable
          onPress={() => router.push("/auth")}
          style={({ pressed }) => [styles.ctaBtn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.ctaBtnText}>Get Started Today</Text>
        </Pressable>
      </View>
    </LegalPageShell>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  h1: {
    fontSize: 38,
    fontWeight: "800",
    color: TEXT,
    textAlign: "center",
    letterSpacing: -0.8,
  },
  heroSub: {
    fontSize: 18,
    lineHeight: 27,
    color: MUTED,
    textAlign: "center",
    maxWidth: 580,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginTop: 6,
  },
  featureCard: {
    flexBasis: "48%",
    flexGrow: 1,
    minWidth: 260,
    padding: 20,
    borderRadius: 14,
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 10,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "rgba(250,130,49,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: TEXT,
  },
  cardDesc: {
    fontSize: 14.5,
    lineHeight: 22,
    color: MUTED,
  },
  valuesList: {
    gap: 12,
  },
  valueCard: {
    padding: 16,
    backgroundColor: "#141416",
    borderLeftWidth: 4,
    borderLeftColor: ORANGE,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    gap: 4,
  },
  valueTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: TEXT,
  },
  cta: {
    alignItems: "center",
    gap: 14,
    paddingVertical: 20,
  },
  ctaTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: TEXT,
  },
  ctaSub: {
    fontSize: 15,
    lineHeight: 23,
    color: MUTED,
    textAlign: "center",
    maxWidth: 500,
  },
  ctaBtn: {
    backgroundColor: ORANGE,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
  },
  ctaBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#ffffff",
  },
});
