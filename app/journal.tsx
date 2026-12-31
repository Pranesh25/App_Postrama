import React, { useEffect, useMemo, useRef, useState } from "react";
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
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Flame,
  ImagePlus,
  Lock,
  Mic,
  NotebookPen,
  Square,
  Trash2,
  Type,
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

const MOODS: Array<{ id: MoodId; label: string; color: string }> = [
  { id: "focused", label: "Focused", color: "#fa8231" },
  { id: "calm", label: "Calm", color: "#6ee7b7" },
  { id: "grateful", label: "Grateful", color: "#c8a34b" },
  { id: "wired", label: "Wired", color: "#f472b6" },
  { id: "curious", label: "Curious", color: "#60a5fa" },
  { id: "tired", label: "Tired", color: "#a1a1aa" },
];

type StoredBlock =
  | { id: string; type: "text"; text: string }
  | { id: string; type: "media"; mediaKind: "image" | "video"; path: string }
  | { id: string; type: "audio"; path: string; durationSec?: number };

type DraftBlock =
  | { id: string; type: "text"; text: string }
  | { id: string; type: "media"; mediaKind: "image" | "video"; uri: string; file: File }
  | { id: string; type: "audio"; uri: string; blob: Blob; durationSec: number; mimeType: string };

type ResolvedBlock =
  | { id: string; type: "text"; text: string }
  | { id: string; type: "media"; mediaKind: "image" | "video"; path: string; url: string | null }
  | { id: string; type: "audio"; path: string; url: string | null; durationSec?: number };

type JournalRow = {
  id: string;
  entry_date: string;
  title: string;
  content: string;
  word_count: number;
  mood: MoodId | null;
  energy: number | null;
  blocks: ResolvedBlock[];
  allMediaPaths: string[];
  created_at: string;
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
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
 * Bento Mind Journal with Full Multi-Block Support:
 * Mix unlimited Text, Photos, ≤30s Videos, and live Voice Recordings in ANY order!
 * All media/audio files live privately in owner-only `journal-media`.
 */
export default function JournalScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  const { width } = useWindowDimensions();
  const isWide = width >= 620;

  const [title, setTitle] = useState("");
  const [blocks, setBlocks] = useState<DraftBlock[]>([
    { id: makeId("txt"), type: "text", text: "" },
  ]);
  const [selectedMood, setSelectedMood] = useState<MoodId>("focused");
  const [energy, setEnergy] = useState(75);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  // Voice Recorder + live AnalyserNode waveform state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [activeMicLabel, setActiveMicLabel] = useState("");
  const [waveBars, setWaveBars] = useState<number[]>(() => Array(16).fill(12));
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vizStreamRef = useRef<MediaStream | null>(null);
  const maxPeakRef = useRef<number>(0);
  const waveRafRef = useRef<number | null>(null);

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
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (waveRafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(waveRafRef.current);
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const { data: entries = [], isLoading, error } = useQuery({
    queryKey: ["journal-bento", userId],
    queryFn: async (): Promise<JournalRow[]> => {
      if (!supabase || !userId) return [];
      const { data, error: err } = await supabase
        .from("journal_entries")
        .select(
          "id, entry_date, title, content, word_count, mood, energy, media_url, media_type, blocks, created_at"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (err) throw err;
      const rows = (data ?? []) as any[];

      // Collect all private storage paths across both legacy media_url and new blocks[]
      const pathSet = new Set<string>();
      for (const r of rows) {
        if (r.media_url && !String(r.media_url).startsWith("http")) {
          pathSet.add(String(r.media_url));
        }
        if (Array.isArray(r.blocks)) {
          for (const b of r.blocks as StoredBlock[]) {
            if ((b.type === "media" || b.type === "audio") && b.path && !b.path.startsWith("http")) {
              pathSet.add(b.path);
            }
          }
        }
      }

      const signedMap = new Map<string, string>();
      const paths = Array.from(pathSet);
      if (paths.length > 0) {
        const { data: signed } = await supabase.storage
          .from("journal-media")
          .createSignedUrls(paths, 3600);
        (signed ?? []).forEach((s) => {
          if (s.path && s.signedUrl) signedMap.set(s.path, s.signedUrl);
        });
      }

      const resolvePath = (p: string) =>
        p.startsWith("http") ? p : signedMap.get(p) ?? null;

      return rows.map((r) => {
        const rawBlocks: StoredBlock[] = Array.isArray(r.blocks) ? r.blocks : [];
        const allMediaPaths: string[] = [];
        let resolvedBlocks: ResolvedBlock[] = [];

        if (rawBlocks.length > 0) {
          resolvedBlocks = rawBlocks.map((b) => {
            if (b.type === "text") return b;
            if (b.path && !b.path.startsWith("http")) allMediaPaths.push(b.path);
            if (b.type === "audio") {
              return { ...b, url: resolvePath(b.path) };
            }
            return { ...b, url: resolvePath(b.path) };
          });
        } else {
          // Back-compat for entries created before multi-block support
          if (r.content) {
            resolvedBlocks.push({ id: `${r.id}-txt`, type: "text", text: r.content });
          }
          if (r.media_url) {
            if (!String(r.media_url).startsWith("http")) allMediaPaths.push(String(r.media_url));
            resolvedBlocks.push({
              id: `${r.id}-media`,
              type: "media",
              mediaKind: r.media_type === "video" ? "video" : "image",
              path: String(r.media_url),
              url: resolvePath(String(r.media_url)),
            });
          }
        }

        return {
          id: r.id,
          entry_date: r.entry_date,
          title: r.title ?? "Reflection",
          content: r.content ?? "",
          word_count: r.word_count ?? 0,
          mood: (r.mood as MoodId | null) ?? null,
          energy: typeof r.energy === "number" ? r.energy : null,
          blocks: resolvedBlocks,
          allMediaPaths,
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

  const wordsThisMonth = useMemo(() => {
    const prefix = todayIso().slice(0, 7);
    return entries
      .filter((e) => e.entry_date?.startsWith(prefix))
      .reduce((acc, e) => acc + (e.word_count ?? 0), 0);
  }, [entries]);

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

  // Block helpers
  const addTextBlock = () => {
    setBlocks((prev) => [...prev, { id: makeId("txt"), type: "text", text: "" }]);
  };

  const updateTextBlock = (id: string, text: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id && b.type === "text" ? { ...b, text } : b))
    );
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => {
      const target = prev.find((b) => b.id === id);
      if (target && (target.type === "media" || target.type === "audio") && target.uri.startsWith("blob:")) {
        URL.revokeObjectURL(target.uri);
      }
      const next = prev.filter((b) => b.id !== id);
      return next.length > 0 ? next : [{ id: makeId("txt"), type: "text", text: "" }];
    });
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    setBlocks((prev) => {
      const targetIdx = idx + dir;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  };

  // Multi-select photo / ≤30s video picker
  const handleAddMedia = () => {
    setNotice(null);
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setNotice({ text: "Media upload is currently supported on web.", isError: true });
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime";
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      if (files.length === 0) return;

      const added: DraftBlock[] = [];
      for (const file of files) {
        const isVideo = file.type.startsWith("video/");
        if (isVideo) {
          if (file.size > MAX_JOURNAL_VIDEO_BYTES) {
            setNotice({ text: `"${file.name}" is too large. Try a shorter clip.`, isError: true });
            continue;
          }
          try {
            const dur = await readVideoDurationWeb(file);
            if (dur > MAX_JOURNAL_VIDEO_SECONDS) {
              setNotice({
                text: `"${file.name}" is ${Math.round(dur)}s long. Journal videos can be up to 30 seconds.`,
                isError: true,
              });
              continue;
            }
          } catch {
            setNotice({ text: `Could not read duration for "${file.name}".`, isError: true });
            continue;
          }
        } else if (file.size > MAX_JOURNAL_IMAGE_BYTES) {
          setNotice({ text: `"${file.name}" is too large.`, isError: true });
          continue;
        }
        added.push({
          id: makeId("med"),
          type: "media",
          mediaKind: isVideo ? "video" : "image",
          uri: URL.createObjectURL(file),
          file,
        });
      }

      if (added.length > 0) {
        setBlocks((prev) => [...prev, ...added]);
      }
    };
    input.click();
  };

  // Live Microphone Voice Recorder with permission check, isolated viz stream,
  // active mic label, and silence/peak detection
  const handleToggleVoiceRecord = async () => {
    setNotice(null);
    if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setNotice({ text: "Voice recording is not supported in this browser.", isError: true });
      return;
    }

    if (isRecording) {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      if (waveRafRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(waveRafRef.current);
        waveRafRef.current = null;
      }
      // Stop MediaRecorder FIRST so final audio chunk flushes cleanly before releasing tracks
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      setWaveBars(Array(16).fill(12));
      return;
    }

    // 1. Check microphone permission state up front when browser supports Permissions API
    try {
      const permStatus = await navigator.permissions?.query?.({
        name: "microphone" as PermissionName,
      });
      if (permStatus?.state === "denied") {
        setNotice({
          text: "Microphone permission is blocked. Click the lock/mic icon in your browser address bar to allow it.",
          isError: true,
        });
        return;
      }
    } catch {
      // Some browsers don't support querying 'microphone' permission — continue to getUserMedia
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
      });

      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack || audioTrack.readyState !== "live") {
        stream.getTracks().forEach((t) => t.stop());
        setNotice({
          text: "Microphone is not active. Check your mic connection or system sound settings.",
          isError: true,
        });
        return;
      }

      audioTrack.enabled = true;
      setActiveMicLabel(audioTrack.label || "Microphone");
      maxPeakRef.current = 0;

      // 2. Clone stream for the live waveform visualizer so MediaRecorder gets an untouched stream
      try {
        const vizStream = stream.clone();
        vizStreamRef.current = vizStream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === "suspended") {
            await ctx.resume().catch(() => {});
          }
          const source = ctx.createMediaStreamSource(vizStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          audioCtxRef.current = ctx;

          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(dataArr);
            let peak = 0;
            const bars: number[] = [];
            for (let i = 0; i < 16; i += 1) {
              const idx = Math.floor((i / 16) * Math.min(dataArr.length, 32));
              const v = dataArr[idx] ?? 0;
              if (v > peak) peak = v;
              bars.push(Math.max(14, Math.min(100, Math.round((v / 255) * 100))));
            }
            if (peak > maxPeakRef.current) maxPeakRef.current = peak;
            setWaveBars(bars);
            waveRafRef.current = requestAnimationFrame(tick);
          };
          waveRafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // Waveform visualizer is optional — recording still proceeds
      }

      // 3. Choose the best supported MIME type (or let browser pick its default)
      const candidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
      const chosen =
        typeof MediaRecorder !== "undefined"
          ? candidates.find((m) => MediaRecorder.isTypeSupported(m))
          : undefined;

      const recorder = chosen
        ? new MediaRecorder(stream, { mimeType: chosen })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        // Now release BOTH recording and visualizer streams cleanly
        stream.getTracks().forEach((t) => t.stop());
        vizStreamRef.current?.getTracks().forEach((t) => t.stop());
        vizStreamRef.current = null;
        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }

        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const actualMime =
          recorder.mimeType || chosen || recordChunksRef.current[0]?.type || "audio/webm";
        const uploadMime = actualMime.split(";")[0] || "audio/webm";
        const blob = new Blob(recordChunksRef.current, { type: actualMime });

        if (blob.size < 100) {
          setNotice({ text: "Recording was too short or empty. Try again.", isError: true });
          setRecordSeconds(0);
          setActiveMicLabel("");
          return;
        }

        // Warn honestly if the selected mic produced pure silence
        if (audioTrack.muted || maxPeakRef.current < 4) {
          setNotice({
            text: `No sound detected from "${audioTrack.label || "your mic"}". Check if your mic is muted or pick another input in browser settings.`,
            isError: true,
          });
        }

        const uri = URL.createObjectURL(blob);
        setBlocks((prev) => [
          ...prev,
          {
            id: makeId("aud"),
            type: "audio",
            uri,
            blob,
            durationSec,
            mimeType: uploadMime,
          },
        ]);
        setRecordSeconds(0);
        setActiveMicLabel("");
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 400);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access in your browser bar."
          : err instanceof Error && err.name === "NotFoundError"
            ? "No microphone was found on this device."
            : "Allow microphone access to record a voice note.";
      setNotice({ text: msg, isError: true });
    }
  };

  const handleSave = async () => {
    if (!supabase || !userId) {
      router.push({ pathname: "/auth", params: { next: "/journal" } });
      return;
    }

    const meaningful = blocks.filter(
      (b) => b.type !== "text" || b.text.trim().length > 0
    );
    if (meaningful.length === 0) {
      setNotice({ text: "Add text, media, or a voice note first.", isError: true });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const storedBlocks: StoredBlock[] = [];
      const textParts: string[] = [];

      for (const b of meaningful) {
        if (b.type === "text") {
          const clean = b.text.trim();
          storedBlocks.push({ id: b.id, type: "text", text: clean });
          textParts.push(clean);
        } else if (b.type === "media") {
          const isVideo = b.mediaKind === "video";
          const uploadBlob = isVideo ? b.file : await compressImageWeb(b.file);
          const ext = isVideo ? (b.file.type.includes("webm") ? "webm" : "mp4") : "jpg";
          const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const contentType = isVideo
            ? b.file.type.startsWith("video/webm")
              ? "video/webm"
              : "video/mp4"
            : "image/jpeg";
          const { error: upErr } = await supabase.storage
            .from("journal-media")
            .upload(path, uploadBlob, { contentType, upsert: false });
          if (upErr) throw upErr;
          storedBlocks.push({ id: b.id, type: "media", mediaKind: b.mediaKind, path });
        } else if (b.type === "audio") {
          const ext = b.mimeType.includes("webm") ? "webm" : "m4a";
          const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const { error: upErr } = await supabase.storage
            .from("journal-media")
            .upload(path, b.blob, { contentType: b.mimeType, upsert: false });
          if (upErr) throw upErr;
          storedBlocks.push({
            id: b.id,
            type: "audio",
            path,
            durationSec: b.durationSec,
          });
        }
      }

      const joinedText = textParts.join("\n\n");
      const words = joinedText ? joinedText.split(/\s+/).filter(Boolean).length : 0;
      const firstMedia = storedBlocks.find((b) => b.type === "media") as
        | { type: "media"; mediaKind: "image" | "video"; path: string }
        | undefined;

      const { error: insErr } = await (supabase.from("journal_entries") as any).insert({
        user_id: userId,
        entry_date: todayIso(),
        title:
          title.trim() ||
          `${MOODS.find((m) => m.id === selectedMood)?.label ?? "Daily"} Check-In`,
        content: joinedText,
        word_count: words,
        mood: selectedMood,
        energy,
        media_url: firstMedia?.path ?? null,
        media_type: firstMedia?.mediaKind ?? null,
        blocks: storedBlocks,
      });
      if (insErr) throw insErr;

      setTitle("");
      setBlocks([{ id: makeId("txt"), type: "text", text: "" }]);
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
      if (entry.allMediaPaths.length > 0) {
        await supabase!.storage.from("journal-media").remove(entry.allMediaPaths);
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
                  <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 44 }}>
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
                      <View style={{ height: 6, borderRadius: 3, backgroundColor: "#0a0a0b", overflow: "hidden" }}>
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

                {/* Tile 3 (Wide): Multi-Block Journal Composer (Text, Photos, ≤30s Videos, Voice Notes) */}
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
                      fontSize: 16,
                      fontWeight: "800",
                      color: "#ffffff",
                      paddingVertical: 4,
                    }}
                  />

                  {/* Ordered Mixed Blocks Stack */}
                  <View style={{ gap: 10 }}>
                    {blocks.map((block, idx) => (
                      <View
                        key={block.id}
                        style={{
                          borderRadius: 14,
                          borderWidth: 1.2,
                          borderColor: "#262523",
                          backgroundColor: "#0a0a0b",
                          padding: 10,
                          gap: 8,
                        }}
                      >
                        {/* Block Header Controls (Reorder + Delete) */}
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: "800", color: "#78736c", letterSpacing: 0.6 }}>
                            {block.type === "text"
                              ? "TEXT"
                              : block.type === "audio"
                                ? `VOICE NOTE · ${formatSec(block.durationSec)}`
                                : block.mediaKind === "video"
                                  ? "VIDEO"
                                  : "PHOTO"}
                          </Text>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            {idx > 0 ? (
                              <Pressable onPress={() => moveBlock(idx, -1)} hitSlop={6}>
                                <ArrowUp size={13} color="#9e9890" />
                              </Pressable>
                            ) : null}
                            {idx < blocks.length - 1 ? (
                              <Pressable onPress={() => moveBlock(idx, 1)} hitSlop={6}>
                                <ArrowDown size={13} color="#9e9890" />
                              </Pressable>
                            ) : null}
                            <Pressable onPress={() => removeBlock(block.id)} hitSlop={6}>
                              <X size={14} color="#9e9890" />
                            </Pressable>
                          </View>
                        </View>

                        {block.type === "text" ? (
                          <TextInput
                            value={block.text}
                            onChangeText={(t) => updateTextBlock(block.id, t)}
                            placeholder="Write your thought…"
                            placeholderTextColor="#6e6a64"
                            multiline
                            textAlignVertical="top"
                            style={{
                              minHeight: 62,
                              fontSize: 14.5,
                              color: "#e8dec8",
                              lineHeight: 21,
                            }}
                          />
                        ) : block.type === "media" ? (
                          <View style={{ borderRadius: 10, overflow: "hidden", backgroundColor: "#000000" }}>
                            {block.mediaKind === "video" && Platform.OS === "web" ? (
                              React.createElement("video", {
                                src: block.uri,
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
                                source={{ uri: block.uri }}
                                style={{ width: "100%", height: 220 }}
                                resizeMode="cover"
                              />
                            )}
                          </View>
                        ) : Platform.OS === "web" ? (
                          React.createElement("audio", {
                            src: block.uri,
                            controls: true,
                            preload: "auto",
                            style: { width: "100%", height: 40, display: "block" },
                          })
                        ) : (
                          <Text style={{ fontSize: 12.5, color: "#c8a34b" }}>
                            Voice recording ({formatSec(block.durationSec)})
                          </Text>
                        )}
                      </View>
                    ))}
                  </View>

                  {/* Live Audio Waveform Bar (visible while recording!) */}
                  {isRecording ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        borderRadius: 16,
                        borderWidth: 1.3,
                        borderColor: "rgba(239,68,68,0.55)",
                        backgroundColor: "rgba(239,68,68,0.1)",
                        paddingHorizontal: 14,
                        paddingVertical: 11,
                      }}
                    >
                      <View style={{ gap: 2 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <View
                            style={{
                              width: 9,
                              height: 9,
                              borderRadius: 5,
                              backgroundColor: "#ef4444",
                            }}
                          />
                          <Text style={{ fontSize: 12, fontWeight: "800", color: "#fca5a5" }}>
                            REC {formatSec(recordSeconds)}
                          </Text>
                        </View>
                        {activeMicLabel ? (
                          <Text
                            numberOfLines={1}
                            style={{ fontSize: 9.5, color: "#9e9890", maxWidth: 140 }}
                          >
                            {activeMicLabel}
                          </Text>
                        ) : null}
                      </View>

                      <View
                        style={{
                          flex: 1,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 3,
                          height: 28,
                        }}
                      >
                        {waveBars.map((pct, i) => (
                          <View
                            key={i}
                            style={{
                              width: 4,
                              height: `${pct}%`,
                              borderRadius: 2,
                              backgroundColor: i % 2 === 0 ? "#fa8231" : "#fca5a5",
                            }}
                          />
                        ))}
                      </View>

                      <Pressable
                        onPress={() => void handleToggleVoiceRecord()}
                        style={{
                          borderRadius: 999,
                          backgroundColor: "#ef4444",
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                        }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#ffffff" }}>
                          Stop
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {/* Add Block Toolbar: + Text | + Media | Record Voice */}
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    <Pressable
                      onPress={addTextBlock}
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
                      <Type size={14} color="#f5f0e6" />
                      <Text style={{ fontSize: 12, fontWeight: "700", color: "#f5f0e6" }}>
                        + Text
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={handleAddMedia}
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
                        + Media
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => void handleToggleVoiceRecord()}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        borderRadius: 999,
                        borderWidth: 1.2,
                        borderColor: isRecording ? "#ef4444" : "#2e2c2a",
                        backgroundColor: isRecording
                          ? "rgba(239,68,68,0.18)"
                          : "#0a0a0b",
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                      }}
                    >
                      {isRecording ? (
                        <Square size={12} color="#fca5a5" fill="#fca5a5" />
                      ) : (
                        <Mic size={14} color="#fa8231" />
                      )}
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: isRecording ? "#fca5a5" : "#f5f0e6",
                        }}
                      >
                        {isRecording ? `Stop (${formatSec(recordSeconds)})` : "+ Voice"}
                      </Text>
                    </Pressable>
                  </View>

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

                  {/* Energy + Save Row */}
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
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
                            paddingHorizontal: 8,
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

              {/* Saved Entries List (renders exact mixed order of text, media & voice blocks!) */}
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
                    Use the composer above to mix text, media, and voice notes.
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
                          gap: 10,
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

                        {/* Render blocks in exact user-arranged order */}
                        <View style={{ gap: 10 }}>
                          {entry.blocks.map((blk) => {
                            if (blk.type === "text") {
                              return (
                                <Text
                                  key={blk.id}
                                  style={{ fontSize: 14.5, color: "#d6d0c6", lineHeight: 22 }}
                                >
                                  {blk.text}
                                </Text>
                              );
                            }
                            if (blk.type === "audio" && blk.url) {
                              return (
                                <View
                                  key={blk.id}
                                  style={{
                                    borderRadius: 12,
                                    borderWidth: 1,
                                    borderColor: "#262523",
                                    backgroundColor: "#0a0a0b",
                                    padding: 8,
                                    gap: 4,
                                  }}
                                >
                                  <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#c8a34b" }}>
                                    🎙 Voice note{blk.durationSec ? ` · ${formatSec(blk.durationSec)}` : ""}
                                  </Text>
                                  {Platform.OS === "web"
                                    ? React.createElement("audio", {
                                        src: blk.url,
                                        controls: true,
                                        preload: "auto",
                                        style: { width: "100%", height: 40, display: "block" },
                                      })
                                    : null}
                                </View>
                              );
                            }
                            if (blk.type === "media" && blk.url) {
                              return (
                                <View
                                  key={blk.id}
                                  style={{
                                    borderRadius: 14,
                                    overflow: "hidden",
                                    borderWidth: 1,
                                    borderColor: "#262523",
                                    backgroundColor: "#000000",
                                  }}
                                >
                                  {blk.mediaKind === "video" && Platform.OS === "web" ? (
                                    React.createElement("video", {
                                      src: blk.url,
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
                                      source={{ uri: blk.url }}
                                      style={{ width: "100%", height: 240 }}
                                      resizeMode="cover"
                                    />
                                  )}
                                </View>
                              );
                            }
                            return null;
                          })}
                        </View>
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
