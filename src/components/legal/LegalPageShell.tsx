import React from "react";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, type Href } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface LegalPageShellProps {
  children: React.ReactNode;
}

const ORANGE = "#fa8231";
const TEXT = "#f5f0e6";
const MUTED = "#a39d94";
const BORDER = "rgba(255,255,255,0.1)";

export function LegalPageShell({ children }: LegalPageShellProps) {
  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      {/* Sticky top navigation bar matching old_web */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push("/")}
          style={styles.brandRow}
          accessibilityRole="link"
          accessibilityLabel="Postrama home"
        >
          <Image
            source={require("../../../assets/postrama-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.brandText}>Postrama</Text>
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push("/auth")}
            style={({ pressed }) => [styles.signInBtn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.signInText}>Sign In</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/auth")}
            style={({ pressed }) => [styles.getStartedBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.getStartedText}>Get Started</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
      >
        <View style={styles.container}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/auth"))}
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
          >
            <ArrowLeft size={16} color={TEXT} />
            <Text style={styles.backText}>Back to Home</Text>
          </Pressable>

          {children}
        </View>

        {/* Footer matching old_web LegalFooter */}
        <View style={styles.footer}>
          <View style={styles.footerLinks}>
            <LegalFooterLink label="Terms" href="/terms" />
            <Text style={styles.footerDot}>·</Text>
            <LegalFooterLink label="Privacy" href="/privacy" />
            <Text style={styles.footerDot}>·</Text>
            <LegalFooterLink label="Guidelines" href="/guidelines" />
            <Text style={styles.footerDot}>·</Text>
            <LegalFooterLink label="About" href="/about" />
            <Text style={styles.footerDot}>·</Text>
            <LegalFooterLink label="Contact" href="/contact" />
          </View>
          <Text style={styles.footerMeta}>© 2026 Postrama. All rights reserved.</Text>
          <Text style={styles.footerMeta}>
            Email:{" "}
            <Text
              style={styles.linkText}
              onPress={() => Linking.openURL("mailto:support@postrama.com")}
            >
              support@postrama.com
            </Text>
          </Text>
          <Text style={styles.footerMeta}>
            Business Address: 578-A, Khagaul, Patna, Bihar, 801105, India
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LegalFooterLink({ label, href }: { label: string; href: Href }) {
  return (
    <Pressable onPress={() => router.push(href)}>
      <Text style={styles.footerLinkText}>{label}</Text>
    </Pressable>
  );
}

export function LegalTitle({ title, updated }: { title: string; updated?: string }) {
  return (
    <View style={styles.titleBlock}>
      <Text style={styles.h1}>{title}</Text>
      {updated ? <Text style={styles.updated}>{updated}</Text> : null}
    </View>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.h2}>{title}</Text>
      {children}
    </View>
  );
}

export function LegalSubheading({ children }: { children: React.ReactNode }) {
  return <Text style={styles.h3}>{children}</Text>;
}

export function LegalParagraph({ children }: { children: React.ReactNode }) {
  return <Text style={styles.paragraph}>{children}</Text>;
}

export function LegalCallout({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.callout}>
      <Text style={styles.calloutText}>{children}</Text>
    </View>
  );
}

export function LegalBullets({
  items,
  ordered = false,
}: {
  items: React.ReactNode[];
  ordered?: boolean;
}) {
  return (
    <View style={styles.list}>
      {items.map((item, idx) => (
        <View key={idx} style={styles.listRow}>
          <Text style={styles.bullet}>{ordered ? `${idx + 1}.` : "•"}</Text>
          <Text style={styles.listItemText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

export function Strong({ children }: { children: React.ReactNode }) {
  return <Text style={styles.strong}>{children}</Text>;
}

export function InlineLink({
  children,
  href,
}: {
  children: React.ReactNode;
  href: Href;
}) {
  return (
    <Text style={styles.linkText} onPress={() => router.push(href)}>
      {children}
    </Text>
  );
}

export function MailLink({ email }: { email: string }) {
  return (
    <Text
      style={styles.linkText}
      onPress={() => Linking.openURL(`mailto:${email}`)}
    >
      {email}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0b0b0c",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: "#000000",
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  brandText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  signInBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  signInText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
  },
  getStartedBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#ffffff",
  },
  getStartedText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#000000",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
  },
  container: {
    width: "100%",
    maxWidth: 896,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 48,
    gap: 24,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
    marginBottom: 8,
  },
  backText: {
    fontSize: 14,
    fontWeight: "600",
    color: TEXT,
  },
  titleBlock: {
    gap: 8,
  },
  h1: {
    fontSize: 36,
    fontWeight: "800",
    color: TEXT,
    letterSpacing: -0.8,
  },
  updated: {
    fontSize: 14,
    color: MUTED,
  },
  section: {
    gap: 12,
  },
  h2: {
    fontSize: 22,
    fontWeight: "700",
    color: TEXT,
    marginTop: 4,
  },
  h3: {
    fontSize: 18,
    fontWeight: "600",
    color: TEXT,
    marginTop: 10,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 24,
    color: MUTED,
  },
  callout: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 16,
  },
  calloutText: {
    fontSize: 14.5,
    lineHeight: 23,
    fontWeight: "600",
    color: TEXT,
  },
  list: {
    gap: 8,
    paddingLeft: 8,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  bullet: {
    fontSize: 15,
    lineHeight: 23,
    color: ORANGE,
    fontWeight: "700",
    minWidth: 14,
  },
  listItemText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 23,
    color: MUTED,
  },
  strong: {
    fontWeight: "700",
    color: TEXT,
  },
  linkText: {
    color: ORANGE,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: BORDER,
    backgroundColor: "#111113",
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 6,
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  footerLinkText: {
    fontSize: 13,
    fontWeight: "600",
    color: TEXT,
  },
  footerDot: {
    fontSize: 13,
    color: "#5f5b55",
  },
  footerMeta: {
    fontSize: 12.5,
    color: MUTED,
    textAlign: "center",
    lineHeight: 19,
  },
});
