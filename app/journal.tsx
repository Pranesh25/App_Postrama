import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Flame,
  ImagePlus,
  Lock,
  NotebookPen,
  Trash2,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { DoodleLoader } from "@/components/ui/DoodleLoader";
import { supabase } from "@/integrations/supabase/client";
import { readVideoDurationWeb } from "@/lib/data/mediaUpload";
import { computeJournalStreak } from "@/lib/data/contentRepository";
import { useAuth } from "@/providers/AuthProvider";

const MAX_JOURNAL_VIDEO_SECONDS = 30.5;
const MAX_JOURNAL_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_JOURNAL_VIDEO_BYTES = 30 * 1024 * 1024;

type MoodId = "focused" | "calm" | "grateful" | "wired" | "tired" | "curious";

const MOODS: Array<{ id: MoodId; label: string; color: string; glow: string }> = [
  { id: "focused", label: "Focused", color: "#fa8231", glow: "rgba(250,130,49,0.5)" },
  { id: "calm", label: "Calm", color: "#6ee7b7", glow: "rgba(110,231,183,0.45)" },
  { id: "grateful", label: "Grateful", color: "#c8a34b", glow: "rgba(200,163,75,0.45)" },
  { id: "wired", label: "Wired", color: "#f472b6", glow: "rgba(244,114,182,0.45)" },
  { id: "curious", label: "Curious", color: "#60a5fa", glow: "rgba(96,165,250,0.45)" },
  { id: "tired", label: "Tired", color: "#a1a1aa", glow: "rgba(161,161,170,0.35)" },
];

type JournalRow = {
  id: string;
  entry_date: string;
  title: string;
  content: string;
  word_count: number;
  mood: MoodId | null;
  energy: number | null;
  media_path: string | null;
  media_type: "image" | "video" | null;
  signed_media_url: string | null;
  created_at: string;
};

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function compressImageWeb(file: File): Promise<Blob> {
  if (Platform.OS !== "web" || typeof document === "undefined") return file;
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new window.Image();
      el.onload = () => res(el);
      el.onerror = () => rej(new Error("Could not read image."));
      el.src = imgUrl;
    });
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob((b) => res(b), "image/jpeg", 0.78)
    );
    return blob ?? file;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

/**
 * Concept 3 — Bento Mind: Futuristic Personal OS Journal
 * - Modular OLED Bento dashboard (Streak sparkline, Mood Orb, Total Reflections, Monthly Words)
 * - Inline 30-Second Check-In composer
 * - Private media uploads (photos & videos max 30 seconds) stored in owner-only `journal-media`
 */
export default function JournalScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  const { width } = useWindowDimensions();
  const isWide = width >= 620;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedMood, setSelectedMood] = useState<MoodId>("focused");
  const [energy, setEnergy] = useState(75);
  const [pendingMedia, setPendingMedia] = useState<{
    uri: string;
    file: File;
    type: "image" | "video";
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Journal — Postrama";
    }
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    return () => {
      if (Platform.OS === "web" && pendingMedia?.uri.startsWith("blob:")) {
        URL.revokeObjectURL(pendingMedia.uri);
      }
    };
  }, [pendingMedia]);

  const { data: entries = [], isLoading, error } = useQuery({
    queryKey: ["journal-bento", userId],
    queryFn: async (): Promise<JournalRow[]> => {
      if (!supabase || !userId) return [];
      const { data, error: err } = await supabase
        .from("journal_entries")
        .select(
          "id, entry_date, title, content, word_count, mood, energy, media_url, media_type, created_at"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (err) throw err;
      const rows = (data ?? []) as any[];

      // Generate owner-only signed URLs for private journal media
      const paths = rows
        .map((r) => r.media_url as string | null)
        .filter((p): p is string => Boolean(p && !p.startsWith("http")));
      const signedMap = new Map<string, string>();
      if (paths.length > 0) {
        const { data: signed } = await supabase.storage
          .from("journal-media")
          .createSignedUrls(paths, 3600);
        (signed ?? []).forEach((s) => {
          if (s.path && s.signedUrl) signedMap.set(s.path, s.signedUrl);
        });
      }

      return rows.map((r) => {
        const rawPath = (r.media_url as string | null) ?? null;
        const resolvedUrl = rawPath
          ? rawPath.startsWith("http")
            ? rawPath
            : signedMap.get(rawPath) ?? null
          : null;
        return {
          id: r.id,
          entry_date: r.entry_date,
          title: r.title ?? "Reflection",
          content: r.content ?? "",
          word_count: r.word_count ?? 0,
          mood: (r.mood as MoodId | null) ?? null,
          energy: typeof r.energy === "number" ? r.energy : null,
          media_path: rawPath,
          media_type: (r.media_type as "image" | "video" | null) ?? null,
          signed_media_url: resolvedUrl,
          created_at: r.created_at,
        };
      });
    },
    enabled: Boolean(userId),
  });

  const streak = useMemo(
    () =>
      computeJournalStreak(
        entries.map((e) => ({
          id: e.id,
          entry_date: e.entry_date,
          title: e.title,
          content: e.content,
          word_count: e.word_count,
          created_at: e.created_at,
        }))
      ),
    [entries]
  );

  // Words written this calendar month
  const wordsThisMonth = useMemo(() => {
    const prefix = todayIso().slice(0, 7);
    return entries
      .filter((e) => e.entry_date?.startsWith(prefix))
      .reduce((acc, e) => acc + (e.word_count ?? 0), 0);
  }, [entries]);

  // Last 7 days word counts for the Bento sparkline
  const sparkBars = useMemo(() => {
    const days: Array<{ iso: string; words: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const dt = new Date(Date.now() - i * 86_400_000);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
        2,
        "0"
      )}-${String(dt.getDate()).padStart(2, "0")}`;
      const words = entries
        .filter((e) => e.entry_date === iso)
        .reduce((sum, e) => sum + (e.word_count ?? 0), 0);
      days.push({ iso, words });
    }
    const maxW = Math.max(10, ...days.map((d) => d.words));
    return days.map((d) => ({
      ...d,
      pct: Math.max(14, Math.round((d.words / maxW) * 100)),
      active: d.words > 0,
    }));
  }, [entries]);

  const latestMoodObj = useMemo(() => {
    const mId = entries[0]?.mood ?? selectedMood;
    return MOODS.find((m) => m.id === mId) ?? MOODS[0];
  }, [entries, selectedMood]);

  const latestEnergy = entries[0]?.energy ?? energy;

  const handlePickMedia = () => {
    setNotice(null);
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setNotice({
        text: "Media upload is currently supported on web.",
        isError: true,
      });
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const isVideo = file.type.startsWith("video/");

      if (isVideo) {
        if (file.size > MAX_JOURNAL_VIDEO_BYTES) {
          setNotice({ text: "That video is too large. Try a shorter clip.", isError: true });
          return;
        }
        try {
          const dur = await readVideoDurationWeb(file);
          if (dur > MAX_JOURNAL_VIDEO_SECONDS) {
            setNotice({
              text: `That video is ${Math.round(dur)}s long. Journal videos can be up to 30 seconds.`,
              isError: true,
            });
            return;
          }
        } catch {
          setNotice({ text: "Could not read video length.", isError: true });
          return;
        }
      } else if (file.size > MAX_JOURNAL_IMAGE_BYTES) {
        setNotice({ text: "That image is too large. Please pick a smaller photo.", isError: true });
        return;
      }

      const uri = URL.createObjectURL(file);
      setPendingMedia({
        uri,
        file,
        type: isVideo ? "video" : "image",
      });
    };
    input.click();
  };

  const handleSave = async () => {
    if (!supabase || !userId) {
      router.push({ pathname: "/auth", params: { next: "/journal" } });
      return;
    }
    if (!content.trim() && !pendingMedia) {
      setNotice({ text: "Write a thought or attach a photo/video first.", isError: true });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      let mediaPath: string | null = null;
      let mediaType: "image" | "video" | null = null;

      if (pendingMedia) {
        const isVideo = pendingMedia.type === "video";
        const uploadBlob = isVideo
          ? pendingMedia.file
          : await compressImageWeb(pendingMedia.file);
        const ext = isVideo
          ? pendingMedia.file.type.includes("webm")
            ? "webm"
            : "mp4"
          : "jpg";
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const contentType = isVideo
          ? pendingMedia.file.type.startsWith("video/webm")
            ? "video/webm"
            : "video/mp4"
          : "image/jpeg";

        const { error: upErr } = await supabase.storage
          .from("journal-media")
          .upload(path, uploadBlob, { contentType, upsert: false });
        if (upErr) throw upErr;
        mediaPath = path;
        mediaType = pendingMedia.type;
      }

      const cleanContent = content.trim();
      const words = cleanContent ? cleanContent.split(/\s+/).filter(Boolean).length : 0;

      const { error: insErr } = await (supabase.from("journal_entries") as any).insert({
        user_id: userId,
        entry_date: todayIso(),
        title: title.trim() || `${MOODS.find((m) => m.id === selectedMood)?.label ?? "Daily"} Check-In`,
        content: cleanContent,
        word_count: words,
        mood: selectedMood,
        energy,
        media_url: mediaPath,
        media_type: mediaType,
      });
      if (insErr) throw insErr;

      setTitle("");
      setContent("");
      setPendingMedia(null);
      setNotice({ text: "Saved privately to your journal ✓", isError: false });
      await queryClient.invalidateQueries({ queryKey: ["journal-bento", userId] });
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : "Could not save entry.",
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: JournalRow) => {
    if (!supabase || !userId) return;
    const doDelete = async () => {
      if (entry.media_path && !entry.media_path.startsWith("http")) {
        await supabase!.storage.from("journal-media").remove([entry.media_path]);
      }
      await supabase!.from("journal_entries").delete().eq("id", entry.id).eq("user_id", userId);
      await queryClient.invalidateQueries({ queryKey: ["journal-bento", userId] });
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm("Delete this journal entry permanently?")) void doDelete();
      return;
    }
    Alert.alert("Delete entry?", "This private entry will be removed.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void doDelete() },
    ]);
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 64,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 820, gap: 14 }}>
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/")
                }
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: "#131315",
                  borderWidth: 1.3,
                  borderColor: "#2e2c2a",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowLeft size={18} color="#f5f0e6" />
              </Pressable>
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <NotebookPen size={18} color="#fa8231" />
                  <Text
                    style={{
                      fontSize: 21,
                      fontWeight: "900",
                      color: "#f5f0e6",
                      letterSpacing: -0.3,
                    }}
                  >
                    Journal
                  </Text>
                </View>
                <Svg width={68} height={6} viewBox="0 0 68 6">
                  <Path
                    d="M1 3 Q9 0 17 3 T34 3 T51 3 T67 3"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: "rgba(110,231,183,0.35)",
                backgroundColor: "rgba(110,231,183,0.08)",
                paddingHorizontal: 11,
                paddingVertical: 5,
              }}
            >
              <Lock size={12} color="#6ee7b7" />
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#6ee7b7" }}>
                Private
              </Text>
            </View>
          </View>

          {!isAuthenticated ? (
            <View
              style={{
                borderRadius: 22,
                borderWidth: 1.4,
                borderStyle: "dashed",
                borderColor: "#2e2c2a",
                backgroundColor: "#0e0e10",
                padding: 40,
                alignItems: "center",
                gap: 12,
                marginTop: 12,
              }}
            >
              <Lock size={28} color="#c8a34b" />
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#f5f0e6" }}>
                Sign in to open your private Journal
              </Text>
              <Pressable
                onPress={() => router.push({ pathname: "/auth", params: { next: "/journal" } })}
                style={{
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 22,
                  paddingVertical: 10,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
                  Sign In
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* BENTO MIND GRID */}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {/* Tile 1: Writing Streak + 7-day Sparkline */}
                <View
                  style={{
                    flexGrow: 1,
                    flexBasis: isWide ? "48%" : "100%",
                    borderRadius: 20,
                    borderWidth: 1.3,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    padding: 16,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#9e9890", letterSpacing: 0.7 }}>
                      WRITING STREAK
                    </Text>
                    <Flame size={16} color="#fa8231" />
                  </View>
                  <Text style={{ fontSize: 30, fontWeight: "900", color: "#fa8231" }}>
                    {streak} {streak === 1 ? "day" : "days"}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "flex-end",
                      gap: 6,
                      height: 44,
                    }}
                  >
                    {sparkBars.map((b) => (
                      <View
                        key={b.iso}
                        style={{
                          flex: 1,
                          height: `${b.pct}%`,
                          borderRadius: 5,
                          backgroundColor: b.active ? "#fa8231" : "rgba(200,163,75,0.22)",
                        }}
                      />
                    ))}
                  </View>
                </View>

                {/* Tile 2: Glowing Mood Orb */}
                <View
                  style={{
                    flexGrow: 1,
                    flexBasis: isWide ? "48%" : "100%",
                    borderRadius: 20,
                    borderWidth: 1.3,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    padding: 16,
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#9e9890", letterSpacing: 0.7 }}>
                    CURRENT MOOD ORB
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                    <View
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 28,
                        backgroundColor: latestMoodObj.color,
                        shadowColor: latestMoodObj.color,
                        shadowOpacity: 0.6,
                        shadowRadius: 18,
                        elevation: 8,
                        borderWidth: 2,
                        borderColor: "rgba(255,255,255,0.28)",
                      }}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={{ fontSize: 20, fontWeight: "900", color: "#ffffff" }}>
                        {latestMoodObj.label}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#9e9890" }}>
                        Energy {latestEnergy}%
                      </Text>
                      <View
                        style={{
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: "#0a0a0b",
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            width: `${latestEnergy}%`,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: latestMoodObj.color,
                          }}
                        />
                      </View>
                    </View>
                  </View>
                </View>

                {/* Tile 3 (Wide): 30-Second Check-In Composer + Media Upload */}
                <View
                  style={{
                    width: "100%",
                    borderRadius: 22,
                    borderWidth: 1.4,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    padding: 16,
                    gap: 12,
                    position: "relative",
                  }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#c8a34b", letterSpacing: 0.7 }}>
                    30-SECOND CHECK-IN
                  </Text>

                  {notice ? (
                    <View
                      style={{
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: notice.isError
                          ? "rgba(239,68,68,0.45)"
                          : "rgba(110,231,183,0.45)",
                        backgroundColor: notice.isError
                          ? "rgba(239,68,68,0.12)"
                          : "rgba(110,231,183,0.1)",
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: notice.isError ? "#fca5a5" : "#6ee7b7",
                        }}
                      >
                        {notice.text}
                      </Text>
                    </View>
                  ) : null}

                  <TextInput
                    value={title}
                    onChangeText={setTitle}
                    placeholder="Title (optional)"
                    placeholderTextColor="#6e6a64"
                    style={{
                      fontSize: 15,
                      fontWeight: "800",
                      color: "#ffffff",
                      paddingVertical: 4,
                    }}
                  />

                  <TextInput
                    value={content}
                    onChangeText={setContent}
                    placeholder="Drop one honest thought before the day ends…"
                    placeholderTextColor="#6e6a64"
                    multiline
                    textAlignVertical="top"
                    style={{
                      minHeight: 82,
                      borderRadius: 14,
                      borderWidth: 1.2,
                      borderColor: "#262523",
                      backgroundColor: "#0a0a0b",
                      padding: 12,
                      fontSize: 14.5,
                      color: "#e8dec8",
                      lineHeight: 21,
                    }}
                  />

                  {/* Pending Media Preview */}
                  {pendingMedia ? (
                    <View
                      style={{
                        position: "relative",
                        borderRadius: 14,
                        overflow: "hidden",
                        borderWidth: 1.2,
                        borderColor: "#2e2c2a",
                        backgroundColor: "#000000",
                      }}
                    >
                      {pendingMedia.type === "video" && Platform.OS === "web" ? (
                        React.createElement("video", {
                          src: pendingMedia.uri,
                          controls: true,
                          playsInline: true,
                          style: {
                            width: "100%",
                            maxHeight: 260,
                            objectFit: "contain",
                            display: "block",
                            backgroundColor: "#000000",
                          },
                        })
                      ) : (
                        <Image
                          source={{ uri: pendingMedia.uri }}
                          style={{ width: "100%", height: 220 }}
                          resizeMode="cover"
                        />
                      )}
                      <Pressable
                        onPress={() => setPendingMedia(null)}
                        style={{
                          position: "absolute",
                          top: 8,
                          right: 8,
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          backgroundColor: "rgba(0,0,0,0.78)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <X size={15} color="#ffffff" />
                      </Pressable>
                    </View>
                  ) : null}

                  {/* Mood Pills */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ flexDirection: "row", gap: 7 }}
                  >
                    {MOODS.map((m) => {
                      const active = selectedMood === m.id;
                      return (
                        <Pressable
                          key={m.id}
                          onPress={() => setSelectedMood(m.id)}
                          style={{
                            borderRadius: 999,
                            borderWidth: 1.2,
                            borderColor: active ? m.color : "#2e2c2a",
                            backgroundColor: active ? `${m.color}22` : "#0a0a0b",
                            paddingHorizontal: 11,
                            paddingVertical: 5,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: active ? "800" : "600",
                              color: active ? m.color : "#b8b2a8",
                            }}
                          >
                            {m.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {/* Energy Selector + Media + Save Row */}
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Pressable
                        onPress={handlePickMedia}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          borderRadius: 999,
                          borderWidth: 1.2,
                          borderColor: "#2e2c2a",
                          backgroundColor: "#0a0a0b",
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                        }}
                      >
                        <ImagePlus size={14} color="#c8a34b" />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#f5f0e6" }}>
                          Media
                        </Text>
                      </Pressable>

                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        {[25, 50, 75, 100].map((lvl) => (
                          <Pressable
                            key={lvl}
                            onPress={() => setEnergy(lvl)}
                            style={{
                              borderRadius: 8,
                              borderWidth: 1,
                              borderColor: energy === lvl ? "#fa8231" : "#262523",
                              backgroundColor: energy === lvl ? "rgba(250,130,49,0.16)" : "#0a0a0b",
                              paddingHorizontal: 7,
                              paddingVertical: 4,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: "700",
                                color: energy === lvl ? "#fa8231" : "#78736c",
                              }}
                            >
                              {lvl}%
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    <Pressable
                      onPress={() => void handleSave()}
                      disabled={saving}
                      style={{
                        borderRadius: 999,
                        backgroundColor: "#fa8231",
                        paddingHorizontal: 20,
                        paddingVertical: 9,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                        {saving ? "Saving..." : "Save Entry ✦"}
                      </Text>
                    </Pressable>
                  </View>

                  {saving ? (
                    <View
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        borderRadius: 22,
                        backgroundColor: "rgba(0,0,0,0.72)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <DoodleLoader size={42} label="Saving..." />
                    </View>
                  ) : null}
                </View>

                {/* Tile 4: Total Reflections */}
                <View
                  style={{
                    flexGrow: 1,
                    flexBasis: "47%",
                    borderRadius: 20,
                    borderWidth: 1.3,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    padding: 16,
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#9e9890", letterSpacing: 0.7 }}>
                    TOTAL REFLECTIONS
                  </Text>
                  <Text style={{ fontSize: 22, fontWeight: "900", color: "#c8a34b" }}>
                    {entries.length} {entries.length === 1 ? "entry" : "entries"}
                  </Text>
                </View>

                {/* Tile 5: Words This Month */}
                <View
                  style={{
                    flexGrow: 1,
                    flexBasis: "47%",
                    borderRadius: 20,
                    borderWidth: 1.3,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    padding: 16,
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#9e9890", letterSpacing: 0.7 }}>
                    WORDS THIS MONTH
                  </Text>
                  <Text style={{ fontSize: 22, fontWeight: "900", color: "#6ee7b7" }}>
                    {wordsThisMonth.toLocaleString()}
                  </Text>
                </View>
              </View>

              {/* Entries List */}
              {isLoading ? (
                <ActivityIndicator color="#fa8231" style={{ paddingVertical: 32 }} />
              ) : error ? (
                <Text style={{ textAlign: "center", color: "#fca5a5", paddingVertical: 24 }}>
                  {error instanceof Error ? error.message : "Could not load journal."}
                </Text>
              ) : entries.length === 0 ? (
                <View
                  style={{
                    borderRadius: 20,
                    borderWidth: 1.3,
                    borderStyle: "dashed",
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0e0e10",
                    padding: 36,
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 14.5, fontWeight: "800", color: "#f5f0e6" }}>
                    No entries yet
                  </Text>
                  <Text style={{ fontSize: 12.5, color: "#9e9890" }}>
                    Use the 30-Second Check-In above to write your first note.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 12, marginTop: 4 }}>
                  {entries.map((entry) => {
                    const moodMeta = MOODS.find((m) => m.id === entry.mood);
                    return (
                      <View
                        key={entry.id}
                        style={{
                          borderRadius: 20,
                          borderWidth: 1.2,
                          borderColor: "#2e2c2a",
                          backgroundColor: "#131315",
                          padding: 16,
                          gap: 9,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <Text style={{ fontSize: 12, fontWeight: "800", color: "#fa8231" }}>
                              {entry.entry_date}
                            </Text>
                            {moodMeta ? (
                              <View
                                style={{
                                  borderRadius: 999,
                                  backgroundColor: `${moodMeta.color}22`,
                                  paddingHorizontal: 8,
                                  paddingVertical: 2,
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: "800",
                                    color: moodMeta.color,
                                  }}
                                >
                                  {moodMeta.label}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                            <Text style={{ fontSize: 11, color: "#78736c" }}>
                              {entry.word_count} words
                            </Text>
                            <Pressable onPress={() => void handleDelete(entry)} hitSlop={8}>
                              <Trash2 size={14} color="#78736c" />
                            </Pressable>
                          </View>
                        </View>

                        <Text style={{ fontSize: 16, fontWeight: "900", color: "#ffffff" }}>
                          {entry.title}
                        </Text>

                        {entry.content ? (
                          <Text style={{ fontSize: 14, color: "#d6d0c6", lineHeight: 21 }}>
                            {entry.content}
                          </Text>
                        ) : null}

                        {entry.signed_media_url ? (
                          <View
                            style={{
                              borderRadius: 14,
                              overflow: "hidden",
                              borderWidth: 1,
                              borderColor: "#262523",
                              backgroundColor: "#000000",
                              marginTop: 4,
                            }}
                          >
                            {entry.media_type === "video" && Platform.OS === "web" ? (
                              React.createElement("video", {
                                src: entry.signed_media_url,
                                controls: true,
                                playsInline: true,
                                preload: "metadata",
                                style: {
                                  width: "100%",
                                  maxHeight: 340,
                                  objectFit: "contain",
                                  display: "block",
                                  backgroundColor: "#000000",
                                },
                              })
                            ) : (
                              <Image
                                source={{ uri: entry.signed_media_url }}
                                style={{ width: "100%", height: 240 }}
                                resizeMode="cover"
                              />
                            )}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
