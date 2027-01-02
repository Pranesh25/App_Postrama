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
  AlignCenter,
  AlignLeft,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Lock,
  Mic,
  NotebookPen,
  PanelLeft,
  Plus,
  Quote,
  Save,
  Search,
  Sparkles,
  Square,
  Strikethrough,
  Trash2,
  Underline,
  Video,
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
const INK_COLORS = [
  "#f5f0e6",
  "#c8a34b",
  "#60a5fa",
  "#e06060",
  "#6ee7b7",
  "#a855f7",
];

const AI_PROMPTS = [
  "What is one small moment today that quietly made you grateful?",
  "If you could tell your future self one honest sentence from today, what would it be?",
  "What energized you today, and what gently drained you?",
  "Write about a place you keep returning to in your mind lately.",
  "What fear feels smaller once you put it into words on paper?",
];

function formatStampDate(iso: string): string {
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso.toUpperCase();
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  return `${months[(parts[1] ?? 1) - 1]} ${String(parts[2]).padStart(2, "0")} ${parts[0]}`;
}

export default function JournalScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  const { width } = useWindowDimensions();
  const isWide = width >= 680;

  const [title, setTitle] = useState("");
  const [blocks, setBlocks] = useState<DraftBlock[]>([
    { id: makeId("txt"), type: "text", text: "" },
  ]);
  const [selectedMood] = useState<MoodId>("focused");
  const [energy] = useState(75);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  // Classic Ruled Notebook & Overview state
  const isDesktop = width >= 860;
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isWriting, setIsWriting] = useState(false);
  const [viewingEntry, setViewingEntry] = useState<JournalRow | null>(null);
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [calExpanded, setCalExpanded] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [entrySearch, setEntrySearch] = useState("");
  const [entryFilter, setEntryFilter] = useState<"all" | "private">("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isStrike, setIsStrike] = useState(false);
  const [headingLevel, setHeadingLevel] = useState<0 | 1 | 2>(0);
  const [textAlign, setTextAlign] = useState<"left" | "center">("left");
  const [verseMode, setVerseMode] = useState(false);
  const [fontStyle, setFontStyle] = useState<"serif" | "sans" | "mono">("serif");
  const [inkColor, setInkColor] = useState("#f5f0e6");
  const [promptIdx, setPromptIdx] = useState(0);
  const [savedLabel, setSavedLabel] = useState("Draft");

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

      setSavedLabel("Saved");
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

  const liveWordCount = useMemo(() => {
    if (viewingEntry) return viewingEntry.word_count;
    return blocks
      .filter((b): b is Extract<DraftBlock, { type: "text" }> => b.type === "text")
      .map((b) => b.text)
      .join(" ")
      .split(/\s+/)
      .filter(Boolean).length;
  }, [blocks, viewingEntry]);

  const activeDateIso = viewingEntry?.entry_date ?? selectedDate ?? todayIso();

  const entryDatesSet = useMemo(() => {
    const s = new Set<string>();
    entries.forEach((e) => {
      if (e.entry_date) s.add(e.entry_date);
    });
    return s;
  }, [entries]);

  const weekDays = useMemo(() => {
    const now = new Date();
    const out: Array<{ label: string; day: number; iso: string }> = [];
    const labels = ["S", "M", "T", "W", "T", "F", "S"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push({
        label: labels[d.getDay()],
        day: d.getDate(),
        iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      });
    }
    return out;
  }, []);

  const calendarCells = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calMonth]);

  const filteredEntries = useMemo(() => {
    const q = entrySearch.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedDate && e.entry_date !== selectedDate) return false;
      if (q) {
        const hay = `${e.title} ${e.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, entrySearch, selectedDate]);

  const startNewPage = () => {
    setViewingEntry(null);
    setTitle("");
    setTags([]);
    setBlocks([{ id: makeId("txt"), type: "text", text: "" }]);
    setSavedLabel("Draft");
    setIsWriting(true);
    setDrawerOpen(false);
  };

  const monthLabel = calMonth.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  const formatEntryBadge = (iso: string) => {
    const parts = iso.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
      return { mon: "", day: iso, wd: "" };
    }
    const dt = new Date(parts[0], (parts[1] ?? 1) - 1, parts[2] ?? 1);
    return {
      mon: dt.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
      day: String(parts[2]),
      wd: dt.toLocaleDateString("en-US", { weekday: "short" }),
    };
  };

  const todayStr = todayIso();
  const showEditor = isWriting || Boolean(viewingEntry);

  const handleAddTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/^#/, "");
    if (clean && !tags.includes(clean) && tags.length < 6) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput("");
  };

  const handleInsertPrefix = (prefix: string) => {
    setBlocks((prev) => {
      const idx = prev.map((b) => b.type).lastIndexOf("text");
      if (idx === -1) {
        return [...prev, { id: makeId("txt"), type: "text", text: prefix }];
      }
      return prev.map((b, i) => {
        if (i !== idx || b.type !== "text") return b;
        const next = b.text ? `${b.text}\n${prefix}` : prefix;
        return { ...b, text: next };
      });
    });
  };

  const handleAiPrompt = () => {
    const prompt = AI_PROMPTS[promptIdx % AI_PROMPTS.length];
    setPromptIdx((i) => i + 1);
    setBlocks((prev) => [
      ...prev,
      { id: makeId("txt"), type: "text", text: `${prompt}\n\n` },
    ]);
    setViewingEntry(null);
  };

  const cycleFont = () => {
    setFontStyle((prev) => (prev === "serif" ? "sans" : prev === "sans" ? "mono" : "serif"));
  };

  const activeFontFamily =
    Platform.OS === "web"
      ? fontStyle === "serif"
        ? 'Georgia, "Times New Roman", serif'
        : fontStyle === "mono"
          ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
          : '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      : fontStyle === "serif"
        ? "serif"
        : fontStyle === "mono"
          ? "monospace"
          : undefined;

  const textStyleOverrides = {
    fontFamily: activeFontFamily,
    fontSize: headingLevel === 1 ? 22 : headingLevel === 2 ? 18 : verseMode ? 15.5 : 15,
    fontWeight: (isBold || headingLevel > 0 ? "800" : "400") as "800" | "400",
    fontStyle: (isItalic || verseMode ? "italic" : "normal") as "italic" | "normal",
    textDecorationLine: (isUnderline && isStrike
      ? "underline line-through"
      : isUnderline
        ? "underline"
        : isStrike
          ? "line-through"
          : "none") as "none" | "underline" | "line-through" | "underline line-through",
    textAlign,
    color: inkColor,
    lineHeight: headingLevel === 1 ? 30 : verseMode ? 28 : 28,
  };

  const ruledLinesBg =
    Platform.OS === "web"
      ? ({
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, rgba(255,235,205,0.065) 28px)",
        } as object)
      : {};

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      {/* Top Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: "#1b1917",
          backgroundColor: "#000000",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable
            onPress={() => {
              if (!isDesktop && showEditor) {
                setIsWriting(false);
                setViewingEntry(null);
              } else if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/");
              }
            }}
            accessibilityLabel="Back"
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft size={17} color="#e6dfd4" />
          </Pressable>
          <Pressable
            onPress={() =>
              isDesktop ? setSidebarOpen((v) => !v) : setDrawerOpen((v) => !v)
            }
            accessibilityLabel="Toggle calendar and entries sidebar"
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              borderWidth: 1,
              borderColor: (isDesktop ? sidebarOpen : drawerOpen) ? "#fa8231" : "#2b2824",
              backgroundColor: (isDesktop ? sidebarOpen : drawerOpen)
                ? "rgba(250,130,49,0.12)"
                : "#121110",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PanelLeft
              size={16}
              color={(isDesktop ? sidebarOpen : drawerOpen) ? "#fa8231" : "#e6dfd4"}
            />
          </Pressable>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
            <NotebookPen size={18} color="#fa8231" />
            <Text style={{ fontSize: 18, fontWeight: "900", color: "#f5f0e6", letterSpacing: -0.3 }}>
              Journal
            </Text>
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: "#3d2c20",
            backgroundColor: "#181412",
            paddingHorizontal: 11,
            paddingVertical: 5,
          }}
        >
          <Flame size={13} color="#fa8231" />
          <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#f5f0e6" }}>
            <Text style={{ color: "#fa8231", fontWeight: "900" }}>{streak}</Text> day streak
          </Text>
        </View>
      </View>

      {/* Slide-out Entries Drawer inside same single screen */}
      {drawerOpen && isAuthenticated ? (
        <View
          style={{
            borderBottomWidth: 1,
            borderBottomColor: "#2b241f",
            backgroundColor: "#0e0c0b",
            paddingHorizontal: 14,
            paddingVertical: 12,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 11, fontWeight: "800", color: "#9e9488", letterSpacing: 0.8 }}>
              PAGES ({entries.length})
            </Text>
            <Pressable
              onPress={startNewPage}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: "#fa8231",
                backgroundColor: "rgba(250,130,49,0.12)",
                paddingHorizontal: 10,
                paddingVertical: 4,
              }}
            >
              <Plus size={12} color="#fa8231" />
              <Text style={{ fontSize: 11, fontWeight: "800", color: "#fa8231" }}>New Page</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {entries.map((entry) => {
              const sel = viewingEntry?.id === entry.id;
              return (
                <Pressable
                  key={entry.id}
                  onPress={() => {
                    setViewingEntry(entry);
                    setTitle(entry.title);
                    setDrawerOpen(false);
                  }}
                  style={{
                    minWidth: 140,
                    maxWidth: 190,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: sel ? "#fa8231" : "#2c2620",
                    backgroundColor: sel ? "#1e1712" : "#151210",
                    paddingHorizontal: 11,
                    paddingVertical: 8,
                    gap: 2,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 10,
                      fontWeight: "800",
                      color: sel ? "#fa8231" : "#8f8578",
                      fontFamily: Platform.OS === "web" ? "ui-monospace, monospace" : "monospace",
                    }}
                  >
                    {entry.entry_date}
                  </Text>
                  <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                    {entry.title}
                  </Text>
                </Pressable>
              );
            })}
            {entries.length === 0 ? (
              <Text style={{ fontSize: 12, color: "#787066", paddingVertical: 6 }}>
                No saved pages yet.
              </Text>
            ) : null}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: isWide ? 24 : 10,
          paddingTop: 14,
          paddingBottom: 92,
          alignItems: "center",
        }}
      >
        {!isAuthenticated ? (
          <View
            style={{
              width: "100%",
              maxWidth: 680,
              borderRadius: 16,
              borderWidth: 1.4,
              borderStyle: "dashed",
              borderColor: "#2e2c2a",
              backgroundColor: "#12100e",
              padding: 40,
              alignItems: "center",
              gap: 12,
              marginTop: 20,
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
              <Text style={{ fontSize: 13, fontWeight: "800", color: "#000000" }}>
                Sign In
              </Text>
            </Pressable>
          </View>
        ) : (
          <View
            style={{
              width: "100%",
              maxWidth: 1180,
              flexDirection: isDesktop ? "row" : "column",
              alignItems: "flex-start",
              gap: 18,
            }}
          >
            {/* LEFT COLUMN: Activity Calendar + Entries List (always shown on desktop, shown first on mobile before writing) */}
            {(isDesktop ? sidebarOpen : !showEditor) ? (
              <View style={{ width: isDesktop ? 310 : "100%", gap: 14 }}>
                {/* On mobile, show the "Start today's entry" CTA card first above calendar so it's immediately reachable */}
                {!isDesktop ? (
                  <View
                    style={{
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: "#262320",
                      backgroundColor: "#0c0b0b",
                      paddingVertical: 26,
                      paddingHorizontal: 20,
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <NotebookPen size={32} color="#e6dfd4" />
                    <Text style={{ fontSize: 19, fontWeight: "800", color: "#f5f0e6" }}>
                      Start today&apos;s entry
                    </Text>
                    <Text style={{ fontSize: 13, color: "#9e968b", textAlign: "center", lineHeight: 19 }}>
                      Your journal is fully private. Only you can read it — unless you choose to publish an entry.
                    </Text>
                    <Pressable
                      onPress={startNewPage}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        marginTop: 4,
                        borderRadius: 10,
                        backgroundColor: "#fa8231",
                        paddingHorizontal: 20,
                        paddingVertical: 11,
                      }}
                    >
                      <Plus size={16} color="#000000" />
                      <Text style={{ fontSize: 14, fontWeight: "800", color: "#000000" }}>
                        Write entry
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {/* COMPACT ULTRA-SLIM INK RIBBON CALENDAR (Concept C — 7 days default, dropdown for full month) */}
                <View
                  style={{
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "#262421",
                    backgroundColor: "#0a0a0c",
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    gap: 7,
                  }}
                >
                  {/* Top row: ‹ Jan 2027 › + ▾ Full toggle */}
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Pressable
                        onPress={() =>
                          setCalMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
                        }
                        hitSlop={8}
                      >
                        <ChevronLeft size={14} color="#bdb6ab" />
                      </Pressable>
                      <Text style={{ fontSize: 12, fontWeight: "800", color: "#e6dfd4" }}>
                        {monthLabel}
                      </Text>
                      <Pressable
                        onPress={() =>
                          setCalMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
                        }
                        hitSlop={8}
                      >
                        <ChevronRight size={14} color="#bdb6ab" />
                      </Pressable>
                    </View>

                    <Pressable
                      onPress={() => setCalExpanded((v) => !v)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderStyle: "dashed",
                        borderColor: "rgba(250,130,49,0.65)",
                        backgroundColor: "rgba(250,130,49,0.1)",
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                      }}
                    >
                      {calExpanded ? (
                        <ChevronUp size={12} color="#fa8231" />
                      ) : (
                        <ChevronDown size={12} color="#fa8231" />
                      )}
                      <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#fa8231" }}>
                        {calExpanded ? "Hide" : "Full"}
                      </Text>
                    </Pressable>
                  </View>

                  {/* 7-Day Week Ribbon (default collapsed view) */}
                  {!calExpanded ? (
                    <View style={{ flexDirection: "row" }}>
                      {weekDays.map((wd) => {
                        const isToday = wd.iso === todayStr;
                        const isSelected = selectedDate === wd.iso;
                        const hasEntry = entryDatesSet.has(wd.iso);
                        return (
                          <Pressable
                            key={wd.iso}
                            onPress={() =>
                              setSelectedDate((prev) => (prev === wd.iso ? null : wd.iso))
                            }
                            style={{
                              flex: 1,
                              alignItems: "center",
                              gap: 3,
                              paddingVertical: 2,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 9.5,
                                fontWeight: "700",
                                color: isToday || isSelected ? "#fa8231" : "#6f6a63",
                              }}
                            >
                              {wd.label}
                            </Text>
                            <View
                              style={{
                                minWidth: 26,
                                paddingHorizontal: 5,
                                height: 22,
                                borderRadius: 999,
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor:
                                  isToday || isSelected
                                    ? "#fa8231"
                                    : hasEntry
                                      ? "rgba(250,130,49,0.16)"
                                      : "transparent",
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: isToday || isSelected || hasEntry ? "900" : "600",
                                  color:
                                    isToday || isSelected
                                      ? "#000000"
                                      : hasEntry
                                        ? "#f5f0e6"
                                        : "#bdb6ab",
                                }}
                              >
                                {wd.day}
                              </Text>
                            </View>
                            {hasEntry && !isToday && !isSelected ? (
                              <View
                                style={{
                                  width: 4,
                                  height: 4,
                                  borderRadius: 2,
                                  backgroundColor: "#fa8231",
                                }}
                              />
                            ) : (
                              <View style={{ height: 4 }} />
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    /* Expanded Full Month Grid */
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: "#2c2823",
                        borderStyle: "dashed",
                        paddingTop: 8,
                        gap: 4,
                      }}
                    >
                      <View style={{ flexDirection: "row" }}>
                        {["S", "M", "T", "W", "T", "F", "S"].map((lbl, idx) => (
                          <Text
                            key={idx}
                            style={{
                              width: "14.285%",
                              textAlign: "center",
                              fontSize: 9.5,
                              fontWeight: "700",
                              color: "#7a746c",
                              paddingBottom: 2,
                            }}
                          >
                            {lbl}
                          </Text>
                        ))}
                      </View>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 4 }}>
                        {calendarCells.map((cell, i) => {
                          if (!cell.day || !cell.iso) {
                            return <View key={`e-${i}`} style={{ width: "14.285%", height: 28 }} />;
                          }
                          const isToday = cell.iso === todayStr;
                          const isSelected = selectedDate === cell.iso;
                          const hasEntry = entryDatesSet.has(cell.iso);
                          return (
                            <View
                              key={cell.iso}
                              style={{
                                width: "14.285%",
                                alignItems: "center",
                                justifyContent: "center",
                                paddingHorizontal: 2,
                              }}
                            >
                              <Pressable
                                onPress={() =>
                                  setSelectedDate((prev) => (prev === cell.iso ? null : cell.iso))
                                }
                                style={{
                                  width: "100%",
                                  height: 27,
                                  borderRadius: 6,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  backgroundColor: isSelected
                                    ? "#fa8231"
                                    : hasEntry
                                      ? "rgba(250,130,49,0.18)"
                                      : "#141315",
                                  borderWidth: isToday ? 1.4 : 0,
                                  borderColor: isToday ? "#f5f0e6" : "transparent",
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 11,
                                    fontWeight: isToday || hasEntry || isSelected ? "800" : "500",
                                    color: isSelected
                                      ? "#000000"
                                      : isToday || hasEntry
                                        ? "#f5f0e6"
                                        : "#9e9890",
                                  }}
                                >
                                  {cell.day}
                                </Text>
                              </Pressable>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {selectedDate ? (
                    <Pressable onPress={() => setSelectedDate(null)}>
                      <Text style={{ fontSize: 10.5, color: "#fa8231", fontWeight: "700", textAlign: "center" }}>
                        {selectedDate} · Clear filter
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                {/* ENTRIES CARD */}
                <View
                  style={{
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: "#23211e",
                    backgroundColor: "#0a0a0b",
                    padding: 16,
                    gap: 11,
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: "800", color: "#f5f0e6" }}>
                    Entries
                  </Text>

                  {/* Search Input */}
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: "#252320",
                      backgroundColor: "#050506",
                      paddingHorizontal: 11,
                      paddingVertical: 8,
                    }}
                  >
                    <Search size={14} color="#7d776f" />
                    <TextInput
                      value={entrySearch}
                      onChangeText={setEntrySearch}
                      placeholder="Search title, tag or content..."
                      placeholderTextColor="#6d6760"
                      style={{ flex: 1, fontSize: 12.5, color: "#f5f0e6" }}
                    />
                  </View>

                  {/* Filter Chips */}
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    <Pressable
                      onPress={() => setEntryFilter("all")}
                      style={{
                        borderRadius: 999,
                        paddingHorizontal: 11,
                        paddingVertical: 5,
                        backgroundColor: entryFilter === "all" ? "#fa8231" : "#151416",
                        borderWidth: 1,
                        borderColor: entryFilter === "all" ? "#fa8231" : "#2a2724",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: "800",
                          color: entryFilter === "all" ? "#000000" : "#cfc8be",
                        }}
                      >
                        All
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setEntryFilter("private")}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                        borderRadius: 999,
                        paddingHorizontal: 11,
                        paddingVertical: 5,
                        backgroundColor: entryFilter === "private" ? "#fa8231" : "#151416",
                        borderWidth: 1,
                        borderColor: entryFilter === "private" ? "#fa8231" : "#2a2724",
                      }}
                    >
                      <Lock size={11} color={entryFilter === "private" ? "#000000" : "#cfc8be"} />
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: "700",
                          color: entryFilter === "private" ? "#000000" : "#cfc8be",
                        }}
                      >
                        Private
                      </Text>
                    </Pressable>
                  </View>

                  {/* Entry Cards */}
                  <View style={{ gap: 9 }}>
                    {filteredEntries.map((entry) => {
                      const badge = formatEntryBadge(entry.entry_date);
                      const active = viewingEntry?.id === entry.id;
                      return (
                        <Pressable
                          key={entry.id}
                          onPress={() => {
                            setViewingEntry(entry);
                            setTitle(entry.title);
                            setIsWriting(false);
                          }}
                          style={{
                            flexDirection: "row",
                            gap: 11,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: active ? "#fa8231" : "#23211e",
                            backgroundColor: active ? "#17120e" : "#100f11",
                            padding: 11,
                          }}
                        >
                          <View
                            style={{
                              width: 44,
                              borderRadius: 8,
                              backgroundColor: "#191716",
                              paddingVertical: 5,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text style={{ fontSize: 9, fontWeight: "800", color: "#9e968b" }}>
                              {badge.mon}
                            </Text>
                            <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6", lineHeight: 18 }}>
                              {badge.day}
                            </Text>
                            <Text style={{ fontSize: 9, color: "#7d776f" }}>{badge.wd}</Text>
                          </View>

                          <View style={{ flex: 1, gap: 3 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                              <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6", flex: 1 }}>
                                {entry.title}
                              </Text>
                              <Lock size={11} color="#7d776f" />
                            </View>
                            <Text numberOfLines={2} style={{ fontSize: 11.5, color: "#9e968b", lineHeight: 16 }}>
                              {entry.content || "Media / voice entry"}
                            </Text>
                            <Text style={{ fontSize: 10, color: "#736d65", marginTop: 1 }}>
                              {entry.word_count} words
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}

                    {filteredEntries.length === 0 ? (
                      <Text style={{ fontSize: 12, color: "#7d776f", textAlign: "center", paddingVertical: 14 }}>
                        {selectedDate ? "No entries on this day." : "No matching entries yet."}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            ) : null}

            {/* RIGHT COLUMN: Either "Start today's entry" prompt OR the Classic Ruled Notebook */}
            <View style={{ flex: 1, width: "100%" }}>
              {!showEditor ? (
                isDesktop ? (
                  <View
                    style={{
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: "#23211e",
                      backgroundColor: "#0a0a0b",
                      paddingVertical: 56,
                      paddingHorizontal: 28,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 12,
                    }}
                  >
                    <NotebookPen size={38} color="#e6dfd4" />
                    <Text style={{ fontSize: 22, fontWeight: "800", color: "#f5f0e6" }}>
                      Start today&apos;s entry
                    </Text>
                    <Text
                      style={{
                        fontSize: 13.5,
                        color: "#9e968b",
                        textAlign: "center",
                        maxWidth: 420,
                        lineHeight: 20,
                      }}
                    >
                      Your journal is fully private. Only you can read it — unless you choose to publish an entry to your feed.
                    </Text>
                    <Pressable
                      onPress={startNewPage}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 7,
                        marginTop: 8,
                        borderRadius: 10,
                        backgroundColor: "#fa8231",
                        paddingHorizontal: 22,
                        paddingVertical: 12,
                      }}
                    >
                      <Plus size={17} color="#000000" />
                      <Text style={{ fontSize: 14, fontWeight: "800", color: "#000000" }}>
                        Write entry
                      </Text>
                    </Pressable>
                  </View>
                ) : null
              ) : (
                /* CLASSIC RULED NOTEBOOK SHEET */
                <View
                  style={{
                    width: "100%",
                    maxWidth: 920,
                    minHeight: 560,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: "#2b241f",
                    backgroundColor: "#151210",
                    overflow: "hidden",
                    position: "relative",
                    paddingLeft: isWide ? 56 : 36,
                    paddingRight: isWide ? 36 : 16,
                    paddingTop: 22,
                    paddingBottom: 16,
                    justifyContent: "space-between",
                    ...(ruledLinesBg as object),
                  }}
                >
            {/* Vertical faint red margin line */}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: isWide ? 38 : 22,
                width: 1,
                backgroundColor: "rgba(200,72,72,0.36)",
              }}
            />

            <View style={{ gap: 12 }}>
              {/* Header: subject : ... | date : RED RUBBER STAMP */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 10.5,
                      color: "#8e8478",
                      fontFamily: Platform.OS === "web" ? "ui-monospace, monospace" : "monospace",
                      marginBottom: 4,
                    }}
                  >
                    subject :
                  </Text>
                  <TextInput
                    value={title}
                    onChangeText={(t) => {
                      setTitle(t);
                      if (viewingEntry) setViewingEntry(null);
                    }}
                    placeholder="My Journey"
                    placeholderTextColor="#5d544b"
                    style={{
                      fontSize: isWide ? 24 : 20,
                      fontStyle: "italic",
                      fontFamily: Platform.OS === "web" ? 'Georgia, "Times New Roman", serif' : "serif",
                      color: "#f5f0e6",
                      borderBottomWidth: 1,
                      borderBottomColor: "#4a4037",
                      borderStyle: "dashed",
                      paddingBottom: 4,
                    }}
                  />
                </View>

                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <Text
                    style={{
                      fontSize: 10.5,
                      color: "#8e8478",
                      fontFamily: Platform.OS === "web" ? "ui-monospace, monospace" : "monospace",
                    }}
                  >
                    date :
                  </Text>
                  <View
                    style={{
                      borderWidth: 1.8,
                      borderColor: "#cf4b4b",
                      backgroundColor: "rgba(207,75,75,0.06)",
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      transform: [{ rotate: "-3.5deg" }],
                    }}
                  >
                    <Text
                      style={{
                        color: "#e06060",
                        fontSize: isWide ? 12 : 10.5,
                        fontWeight: "800",
                        letterSpacing: 1.3,
                        fontFamily: Platform.OS === "web" ? "ui-monospace, monospace" : "monospace",
                      }}
                    >
                      {formatStampDate(activeDateIso)}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Tags + Save Row */}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, flex: 1 }}>
                  <TextInput
                    value={tagInput}
                    onChangeText={setTagInput}
                    onSubmitEditing={handleAddTag}
                    placeholder="Add tags — press Enter"
                    placeholderTextColor="#7a7064"
                    style={{
                      minWidth: 165,
                      fontSize: 12,
                      color: "#e6dfd4",
                      backgroundColor: "#1d1916",
                      borderWidth: 1,
                      borderColor: "#302923",
                      borderRadius: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                    }}
                  />
                  {tags.map((tag) => (
                    <Pressable
                      key={tag}
                      onPress={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      style={{
                        borderRadius: 5,
                        borderWidth: 1,
                        borderColor: "#3a3027",
                        backgroundColor: "#211c17",
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                      }}
                    >
                      <Text style={{ fontSize: 11, color: "#c8a34b" }}>#{tag} ×</Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  onPress={() => void handleSave()}
                  disabled={saving}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 7,
                    borderWidth: 1,
                    borderColor: "#383029",
                    backgroundColor: "#1c1815",
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                  }}
                >
                  <Save size={13} color="#e6dfd4" />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#e6dfd4" }}>
                    {saving ? "Saving…" : "Save"}
                  </Text>
                </Pressable>
              </View>

              {/* Notice Toast */}
              {notice ? (
                <View
                  style={{
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: notice.isError ? "rgba(239,68,68,0.45)" : "rgba(110,231,183,0.45)",
                    backgroundColor: notice.isError ? "rgba(239,68,68,0.12)" : "rgba(110,231,183,0.1)",
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "600", color: notice.isError ? "#fca5a5" : "#6ee7b7" }}>
                    {notice.text}
                  </Text>
                </View>
              ) : null}

              {/* Classic Black Formatting Toolbar */}
              {!viewingEntry ? (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: "#060607",
                    borderWidth: 1,
                    borderColor: "#26221e",
                    borderRadius: 8,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                  }}
                >
                  {[
                    { key: "b", active: isBold, onPress: () => setIsBold((v) => !v), node: <Bold size={13} color={isBold ? "#fa8231" : "#e5dfd5"} /> },
                    { key: "i", active: isItalic, onPress: () => setIsItalic((v) => !v), node: <Italic size={13} color={isItalic ? "#fa8231" : "#e5dfd5"} /> },
                    { key: "u", active: isUnderline, onPress: () => setIsUnderline((v) => !v), node: <Underline size={13} color={isUnderline ? "#fa8231" : "#e5dfd5"} /> },
                    { key: "s", active: isStrike, onPress: () => setIsStrike((v) => !v), node: <Strikethrough size={13} color={isStrike ? "#fa8231" : "#e5dfd5"} /> },
                  ].map((btn) => (
                    <Pressable
                      key={btn.key}
                      onPress={btn.onPress}
                      style={{
                        paddingHorizontal: 7,
                        paddingVertical: 5,
                        borderRadius: 5,
                        backgroundColor: btn.active ? "#261c14" : "transparent",
                      }}
                    >
                      {btn.node}
                    </Pressable>
                  ))}

                  <View style={{ width: 1, height: 16, backgroundColor: "#2d2823", marginHorizontal: 3 }} />

                  <Pressable
                    onPress={() => setHeadingLevel((v) => (v === 1 ? 0 : 1))}
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 4,
                      borderRadius: 5,
                      backgroundColor: headingLevel === 1 ? "#261c14" : "transparent",
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "800", color: headingLevel === 1 ? "#fa8231" : "#e5dfd5" }}>H1</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setHeadingLevel((v) => (v === 2 ? 0 : 2))}
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 4,
                      borderRadius: 5,
                      backgroundColor: headingLevel === 2 ? "#261c14" : "transparent",
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "800", color: headingLevel === 2 ? "#fa8231" : "#e5dfd5" }}>H2</Text>
                  </Pressable>

                  <Pressable onPress={() => handleInsertPrefix("• ")} style={{ paddingHorizontal: 6, paddingVertical: 5 }}>
                    <List size={14} color="#e5dfd5" />
                  </Pressable>
                  <Pressable onPress={() => handleInsertPrefix("1. ")} style={{ paddingHorizontal: 6, paddingVertical: 5 }}>
                    <ListOrdered size={14} color="#e5dfd5" />
                  </Pressable>
                  <Pressable onPress={() => handleInsertPrefix("> ")} style={{ paddingHorizontal: 6, paddingVertical: 5 }}>
                    <Quote size={13} color="#e5dfd5" />
                  </Pressable>

                  <View style={{ width: 1, height: 16, backgroundColor: "#2d2823", marginHorizontal: 3 }} />

                  <Pressable onPress={() => setTextAlign("left")} style={{ paddingHorizontal: 5, paddingVertical: 5 }}>
                    <AlignLeft size={13} color={textAlign === "left" ? "#fa8231" : "#bdb6ab"} />
                  </Pressable>
                  <Pressable onPress={() => setTextAlign("center")} style={{ paddingHorizontal: 5, paddingVertical: 5 }}>
                    <AlignCenter size={13} color={textAlign === "center" ? "#fa8231" : "#bdb6ab"} />
                  </Pressable>

                  <View style={{ width: 1, height: 16, backgroundColor: "#2d2823", marginHorizontal: 3 }} />

                  <Pressable
                    onPress={() => setVerseMode((v) => !v)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 5,
                      backgroundColor: verseMode ? "rgba(200,163,75,0.18)" : "transparent",
                      borderWidth: verseMode ? 1 : 0,
                      borderColor: "#c8a34b",
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "700", color: verseMode ? "#c8a34b" : "#e5dfd5" }}>
                      Verse
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={cycleFont}
                    style={{ paddingHorizontal: 7, paddingVertical: 4, borderRadius: 5 }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#e5dfd5" }}>
                      T {fontStyle === "serif" ? "Serif" : fontStyle === "mono" ? "Mono" : "Sans"}
                    </Text>
                  </Pressable>

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginLeft: 4 }}>
                    {INK_COLORS.map((hex) => (
                      <Pressable
                        key={hex}
                        onPress={() => setInkColor(hex)}
                        style={{
                          width: 15,
                          height: 15,
                          borderRadius: 8,
                          backgroundColor: hex,
                          borderWidth: inkColor === hex ? 2 : 0,
                          borderColor: "#ffffff",
                        }}
                      />
                    ))}
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={{ fontSize: 11, color: "#c8a34b", fontWeight: "700" }}>
                    Viewing saved page
                  </Text>
                  <Pressable onPress={startNewPage}>
                    <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#fa8231" }}>
                      + Write new page
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* Content Area: Either viewing a saved entry OR editing current page */}
              {viewingEntry ? (
                <View style={{ gap: 16, paddingVertical: 8, minHeight: 260 }}>
                  {viewingEntry.blocks.map((blk) => {
                    if (blk.type === "text") {
                      return (
                        <Text
                          key={blk.id}
                          style={{
                            ...textStyleOverrides,
                            color: "#e9e1d5",
                          }}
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
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: "#332a23",
                            backgroundColor: "#1d1916",
                            padding: 10,
                            gap: 5,
                            maxWidth: 420,
                          }}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#c8a34b" }}>
                            Voice memo{blk.durationSec ? ` · ${formatSec(blk.durationSec)}` : ""}
                          </Text>
                          {Platform.OS === "web"
                            ? React.createElement("audio", {
                                src: blk.url,
                                controls: true,
                                preload: "auto",
                                style: { width: "100%", height: 38, display: "block" },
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
                            alignSelf: "flex-start",
                            backgroundColor: "#231e19",
                            padding: 8,
                            paddingBottom: 20,
                            borderWidth: 1,
                            borderColor: "#362e27",
                            transform: [{ rotate: "-1.5deg" }],
                            marginTop: 10,
                            maxWidth: 320,
                            position: "relative",
                          }}
                        >
                          {/* Golden masking tape */}
                          <View
                            style={{
                              position: "absolute",
                              top: -9,
                              alignSelf: "center",
                              width: 56,
                              height: 16,
                              backgroundColor: "rgba(200,163,75,0.78)",
                              transform: [{ rotate: "2deg" }],
                              zIndex: 5,
                            }}
                          />
                          {blk.mediaKind === "video" && Platform.OS === "web" ? (
                            React.createElement("video", {
                              src: blk.url,
                              controls: true,
                              playsInline: true,
                              preload: "metadata",
                              style: {
                                width: 290,
                                maxWidth: "100%",
                                maxHeight: 240,
                                objectFit: "contain",
                                display: "block",
                                backgroundColor: "#000000",
                              },
                            })
                          ) : (
                            <Image
                              source={{ uri: blk.url }}
                              style={{ width: 290, height: 210, maxWidth: "100%" }}
                              resizeMode="cover"
                            />
                          )}
                        </View>
                      );
                    }
                    return null;
                  })}
                </View>
              ) : (
                <View style={{ gap: 12, paddingVertical: 6, minHeight: 260 }}>
                  {blocks.map((block, idx) => (
                    <View key={block.id} style={{ position: "relative" }}>
                      {block.type === "text" ? (
                        <TextInput
                          value={block.text}
                          onChangeText={(t) => updateTextBlock(block.id, t)}
                          placeholder={
                            idx === 0
                              ? "Begin writing your thoughts here… (Shift+Enter for soft break, Verse mode preserves poems & shayari)"
                              : "Continue writing…"
                          }
                          placeholderTextColor="#5d544b"
                          multiline
                          textAlignVertical="top"
                          style={{
                            minHeight: idx === 0 ? 180 : 68,
                            ...textStyleOverrides,
                            paddingRight: 26,
                          }}
                        />
                      ) : block.type === "media" ? (
                        /* Taped Polaroid Frame for Photos & ≤30s Videos */
                        <View
                          style={{
                            alignSelf: "flex-start",
                            backgroundColor: "#231e19",
                            padding: 8,
                            paddingBottom: 20,
                            borderWidth: 1,
                            borderColor: "#362e27",
                            transform: [{ rotate: idx % 2 === 0 ? "-1.5deg" : "1.2deg" }],
                            marginTop: 12,
                            maxWidth: 320,
                            position: "relative",
                          }}
                        >
                          <View
                            style={{
                              position: "absolute",
                              top: -9,
                              alignSelf: "center",
                              width: 56,
                              height: 16,
                              backgroundColor: "rgba(200,163,75,0.78)",
                              transform: [{ rotate: "2deg" }],
                              zIndex: 5,
                            }}
                          />
                          {block.mediaKind === "video" && Platform.OS === "web" ? (
                            React.createElement("video", {
                              src: block.uri,
                              controls: true,
                              playsInline: true,
                              style: {
                                width: 290,
                                maxWidth: "100%",
                                maxHeight: 240,
                                objectFit: "contain",
                                display: "block",
                                backgroundColor: "#000000",
                              },
                            })
                          ) : (
                            <Image
                              source={{ uri: block.uri }}
                              style={{ width: 290, height: 210, maxWidth: "100%" }}
                              resizeMode="cover"
                            />
                          )}
                        </View>
                      ) : (
                        /* Inline Voice Memo Card */
                        <View
                          style={{
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: "#332a23",
                            backgroundColor: "#1d1916",
                            padding: 10,
                            gap: 5,
                            maxWidth: 440,
                          }}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#c8a34b" }}>
                            Voice memo · {formatSec(block.durationSec)}
                          </Text>
                          {Platform.OS === "web" ? (
                            React.createElement("audio", {
                              src: block.uri,
                              controls: true,
                              preload: "auto",
                              style: { width: "100%", height: 38, display: "block" },
                            })
                          ) : null}
                        </View>
                      )}

                      {/* Subtle block controls */}
                      {blocks.length > 1 || block.type !== "text" ? (
                        <View
                          style={{
                            position: "absolute",
                            top: 4,
                            right: 2,
                            flexDirection: "row",
                            gap: 5,
                            backgroundColor: "rgba(18,16,14,0.85)",
                            borderRadius: 6,
                            paddingHorizontal: 5,
                            paddingVertical: 3,
                          }}
                        >
                          {idx > 0 ? (
                            <Pressable onPress={() => moveBlock(idx, -1)} hitSlop={6}>
                              <ArrowUp size={12} color="#9e9488" />
                            </Pressable>
                          ) : null}
                          {idx < blocks.length - 1 ? (
                            <Pressable onPress={() => moveBlock(idx, 1)} hitSlop={6}>
                              <ArrowDown size={12} color="#9e9488" />
                            </Pressable>
                          ) : null}
                          <Pressable onPress={() => removeBlock(block.id)} hitSlop={6}>
                            <X size={12} color="#e06060" />
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  ))}

                  <Text style={{ fontSize: 11, color: "#787066", marginTop: 4 }}>
                    Tip: Add Photo, ≤30s Video, or Voice memo inline — Verse mode preserves spaces for poems &amp; shayari.
                  </Text>
                </View>
              )}

              {/* Live Audio Waveform Recorder Strip */}
              {isRecording ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    borderRadius: 12,
                    borderWidth: 1.2,
                    borderColor: "rgba(239,68,68,0.55)",
                    backgroundColor: "rgba(239,68,68,0.1)",
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                  }}
                >
                  <View style={{ gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#ef4444" }} />
                      <Text style={{ fontSize: 12, fontWeight: "800", color: "#fca5a5" }}>
                        REC {formatSec(recordSeconds)}
                      </Text>
                    </View>
                    {activeMicLabel ? (
                      <Text numberOfLines={1} style={{ fontSize: 9.5, color: "#9e9890", maxWidth: 140 }}>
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
                      height: 26,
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
                    <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#ffffff" }}>Stop</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Bottom Notebook Dock */}
            <View style={{ marginTop: 20 }}>
              <View
                style={{
                  borderTopWidth: 1,
                  borderTopColor: "rgba(255,235,205,0.14)",
                  borderStyle: "dashed",
                  paddingTop: 12,
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <Pressable
                    onPress={handleAddMedia}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 7,
                      backgroundColor: "#1b1816",
                      borderWidth: 1,
                      borderColor: "#2e2925",
                    }}
                  >
                    <ImagePlus size={14} color="#e5dfd5" />
                    <Text style={{ fontSize: 12, fontWeight: "600", color: "#e5dfd5" }}>Photo</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleAddMedia}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 7,
                      backgroundColor: "#1b1816",
                      borderWidth: 1,
                      borderColor: "#2e2925",
                    }}
                  >
                    <Video size={14} color="#c8a34b" />
                    <Text style={{ fontSize: 12, fontWeight: "600", color: "#e5dfd5" }}>30s</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void handleToggleVoiceRecord()}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 7,
                      backgroundColor: isRecording ? "rgba(239,68,68,0.16)" : "#1b1816",
                      borderWidth: 1,
                      borderColor: isRecording ? "#ef4444" : "#2e2925",
                    }}
                  >
                    {isRecording ? (
                      <Square size={12} color="#fca5a5" fill="#fca5a5" />
                    ) : (
                      <Mic size={14} color="#e5dfd5" />
                    )}
                    <Text style={{ fontSize: 12, fontWeight: "600", color: isRecording ? "#fca5a5" : "#e5dfd5" }}>
                      {isRecording ? "Stop" : "Voice"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleAiPrompt}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                      borderRadius: 7,
                      backgroundColor: "rgba(250,130,49,0.08)",
                      borderWidth: 1,
                      borderColor: "#fa8231",
                    }}
                  >
                    <Sparkles size={13} color="#fa8231" />
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#fa8231" }}>AI prompt</Text>
                  </Pressable>

                  {viewingEntry ? (
                    <Pressable
                      onPress={() => {
                        void handleDelete(viewingEntry);
                        startNewPage();
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                        paddingHorizontal: 8,
                        paddingVertical: 6,
                      }}
                    >
                      <Trash2 size={13} color="#e06060" />
                      <Text style={{ fontSize: 12, fontWeight: "600", color: "#e06060" }}>Delete</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={{ fontSize: 11.5, color: "#93887b" }}>
                    {savedLabel} · {liveWordCount} words
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#332c26",
                      backgroundColor: "#1b1816",
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                    }}
                  >
                    <Lock size={11} color="#9e9488" />
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#e5dfd5" }}>Private</Text>
                  </View>
                </View>
              </View>

              {/* Typewriter signature footer */}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginTop: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    color: "#6c6359",
                    fontFamily: Platform.OS === "web" ? "ui-monospace, monospace" : "monospace",
                  }}
                >
                  postrama · journal
                </Text>
                <Text
                  style={{
                    fontSize: 10,
                    color: "#6c6359",
                    fontFamily: Platform.OS === "web" ? "ui-monospace, monospace" : "monospace",
                  }}
                >
                  {activeDateIso}
                </Text>
              </View>
            </View>

            {saving ? (
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: "rgba(0,0,0,0.7)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <DoodleLoader size={42} label="Saving page…" />
              </View>
            ) : null}
                </View>
              )}
            </View>
          </View>
        )}

        {isLoading && isAuthenticated ? (
          <ActivityIndicator color="#fa8231" style={{ marginTop: 16 }} />
        ) : null}
        {error && isAuthenticated ? (
          <Text style={{ color: "#fca5a5", marginTop: 12, fontSize: 12 }}>
            {error instanceof Error ? error.message : "Could not load journal."}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
