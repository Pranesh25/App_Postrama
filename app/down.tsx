import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Heart, RefreshCw } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/integrations/supabase/client";
import { currentEpisode } from "@/lib/downStories";

const ORANGE = "#fa8231";
const TEXT = "#f5f0e6";
const MUTED = "#a39d94";

export default function DownScreen() {
  const episode = currentEpisode();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [checking, setChecking] = useState(false);
  const [stillDown, setStillDown] = useState(false);
  const [vibes, setVibes] = useState(0);

  const retry = async () => {
    setChecking(true);
    setStillDown(false);
    try {
      if (!supabase) {
        setStillDown(true);
        return;
      }
      const { error } = await supabase
        .from("public_profiles")
        .select("id")
        .limit(1);
      if (error) {
        setStillDown(true);
        return;
      }
      const target =
        from && from.startsWith("/") && from !== "/down" ? from : "/";
      router.replace(target as "/");
    } catch {
      setStillDown(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>
            THIS WEEK'S EPISODE · {episode.title.toUpperCase()}
          </Text>
          <Text style={styles.h1}>Postrama is taking a nap.</Text>
          <Text style={styles.sub}>
            Our CEO is broke and can't keep a website running. Here's how it
            happened.
          </Text>
        </View>

        {/* Comic panel image */}
        <View style={styles.imageCard}>
          <Image
            source={episode.image}
            style={styles.comicImage}
            resizeMode="cover"
            accessibilityLabel={episode.imageAlt}
          />
        </View>

        {/* Chapters */}
        <View style={styles.chapters}>
          {episode.chapters.map((chapter, i) => (
            <View key={i} style={styles.chapterCard}>
              <Text style={styles.chapterText}>{chapter}</Text>
            </View>
          ))}
        </View>

        {/* Testimonials */}
        <View style={styles.testimonialsSection}>
          <Text style={styles.h2}>What people are saying</Text>
          <View style={styles.testimonialsGrid}>
            {episode.testimonials.map((t, i) => (
              <View key={i} style={styles.quoteCard}>
                <Text style={styles.quoteText}>“{t.quote}”</Text>
                <Text style={styles.quoteName}>— {t.name}</Text>
                <Text style={styles.quoteDisclaimer}>
                  TOTALLY REAL. TRUST US.
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Retry box */}
        <View style={styles.retryCard}>
          <Text style={styles.retrySub}>
            Our servers are napping. Try again in a few minutes.
          </Text>
          <View style={styles.retryRow}>
            <Pressable
              onPress={retry}
              disabled={checking}
              style={({ pressed }) => [
                styles.primaryBtn,
                (pressed || checking) && { opacity: 0.8 },
              ]}
            >
              {checking ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <RefreshCw size={16} color="#ffffff" />
              )}
              <Text style={styles.primaryBtnText}>Try again</Text>
            </Pressable>

            {episode.button ? (
              <Pressable
                onPress={() => router.push(episode.button!.to)}
                style={({ pressed }) => [
                  styles.outlineBtn,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={styles.outlineBtnText}>
                  {episode.button.label}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {stillDown ? (
            <Text style={styles.stillDown}>
              Still snoring. Give it a minute.
            </Text>
          ) : null}
        </View>

        {/* Good vibes counter */}
        <View style={styles.vibesSection}>
          <Text style={styles.vibesTitle}>
            Please send 25 good vibes to keep the lights on.
          </Text>
          <Text style={styles.vibesSub}>
            No money, just vibes. He's used to not getting money.
          </Text>
          <Pressable
            onPress={() => setVibes((v) => Math.min(25, v + 1))}
            style={({ pressed }) => [
              styles.vibeBtn,
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            <Heart
              size={18}
              color={ORANGE}
              fill={vibes > 0 ? ORANGE : "none"}
            />
            <Text style={styles.vibeBtnText}>Send a vibe ({vibes}/25)</Text>
          </Pressable>
          {vibes >= 25 ? (
            <Text style={styles.vibesDone}>
              25 vibes received. The CEO is crying happy tears. Servers still
              asleep, though.
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0b0b0c",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    maxWidth: 880,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 72,
    gap: 28,
  },
  hero: {
    alignItems: "center",
    gap: 12,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2.5,
    color: ORANGE,
    textAlign: "center",
  },
  h1: {
    fontSize: 40,
    fontWeight: "800",
    color: TEXT,
    textAlign: "center",
    letterSpacing: -0.8,
  },
  sub: {
    fontSize: 17,
    lineHeight: 25,
    color: MUTED,
    textAlign: "center",
    maxWidth: 580,
  },
  imageCard: {
    width: "100%",
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#141416",
  },
  comicImage: {
    width: "100%",
    aspectRatio: 16 / 9,
  },
  chapters: {
    gap: 12,
  },
  chapterCard: {
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    padding: 18,
  },
  chapterText: {
    fontSize: 16,
    lineHeight: 24,
    color: TEXT,
  },
  testimonialsSection: {
    gap: 16,
    paddingTop: 8,
  },
  h2: {
    fontSize: 28,
    fontWeight: "700",
    color: TEXT,
    textAlign: "center",
  },
  testimonialsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  quoteCard: {
    flexBasis: "48%",
    flexGrow: 1,
    minWidth: 250,
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    padding: 18,
    gap: 8,
  },
  quoteText: {
    fontSize: 15,
    lineHeight: 22,
    color: TEXT,
  },
  quoteName: {
    fontSize: 13,
    color: MUTED,
  },
  quoteDisclaimer: {
    fontSize: 10,
    letterSpacing: 1.5,
    color: "rgba(250,130,49,0.75)",
    fontWeight: "700",
  },
  retryCard: {
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    padding: 26,
    alignItems: "center",
    gap: 14,
  },
  retrySub: {
    fontSize: 15,
    color: MUTED,
    textAlign: "center",
  },
  retryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: ORANGE,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  outlineBtn: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  outlineBtnText: {
    fontSize: 14.5,
    fontWeight: "600",
    color: TEXT,
  },
  stillDown: {
    fontSize: 13.5,
    color: MUTED,
  },
  vibesSection: {
    alignItems: "center",
    gap: 10,
    paddingTop: 8,
  },
  vibesTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: TEXT,
    textAlign: "center",
  },
  vibesSub: {
    fontSize: 14,
    color: MUTED,
    textAlign: "center",
  },
  vibeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: "rgba(250,130,49,0.1)",
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 999,
  },
  vibeBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: TEXT,
  },
  vibesDone: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "600",
    color: ORANGE,
    textAlign: "center",
    maxWidth: 420,
  },
});
