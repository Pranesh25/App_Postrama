import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Languages,
  Mic,
  MoreVertical,
  Paperclip,
  Pencil,
  Phone,
  Reply,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  Video,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import {
  GifPickerModal,
  type SelectedGiphyItem,
} from "@/components/media/GifPickerModal";
import { Avatar } from "@/components/ui/Avatar";
import { blockUser } from "@/lib/data/blockRepository";
import { supabase } from "@/integrations/supabase/client";
import {
  deleteDirectMessage,
  fetchConversationDetail,
  sendDirectMessage,
  toggleMessageReaction,
  updateDirectMessage,
} from "@/lib/data/messagingRepository";
import { uploadPostMedia } from "@/lib/data/mediaUpload";
import type { DirectMessage } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";
import { useCall } from "@/providers/CallProvider";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

const QUICK_REACTIONS = ["👍", "❤️", "🔥", "😂"];

const TRANSLATE_LANGUAGES = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "bn", label: "Bengali", native: "বাংলা" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
  { code: "mr", label: "Marathi", native: "मराठी" },
  { code: "ta", label: "Tamil", native: "தமிழ்" },
  { code: "ur", label: "Urdu", native: "اردو" },
  { code: "gu", label: "Gujarati", native: "ગુજરાતી" },
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml", label: "Malayalam", native: "മലയാളം" },
  { code: "or", label: "Odia", native: "ଓଡ଼ିଆ" },
  { code: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "as", label: "Assamese", native: "অসমীয়া" },
  { code: "mai", label: "Maithili", native: "मैथिली" },
  { code: "sa", label: "Sanskrit", native: "संस्कृतम्" },
  { code: "ne", label: "Nepali", native: "नेपाली" },
  { code: "sd", label: "Sindhi", native: "سنڌي" },
  { code: "es", label: "Spanish", native: "Español" },
  { code: "fr", label: "French", native: "Français" },
  { code: "de", label: "German", native: "Deutsch" },
  { code: "pt", label: "Portuguese", native: "Português" },
  { code: "ar", label: "Arabic", native: "العربية" },
  { code: "ru", label: "Russian", native: "Русский" },
  { code: "ja", label: "Japanese", native: "日本語" },
  { code: "ko", label: "Korean", native: "한국어" },
  { code: "zh", label: "Chinese", native: "中文" },
  { code: "id", label: "Indonesian", native: "Bahasa Indonesia" },
  { code: "tr", label: "Turkish", native: "Türkçe" },
  { code: "vi", label: "Vietnamese", native: "Tiếng Việt" },
  { code: "th", label: "Thai", native: "ไทย" },
] as const;

const LANG_STORAGE_KEY = "postrama_preferred_lang";
const AUTO_TR_STORAGE_KEY = "postrama_auto_translate";

type TranslatedEntry = { text: string; sourceLang: string };

/**
 * OLED Black Doodled/Zine Chat View:
 * - Realtime sync on messages (instant delivery + read receipts + zero refresh!)
 * - Search inside chat + ⋯ menu (Block / Report)
 * - Photos/videos (via post-media), GIFs/Stickers (giphy-proxy), live Voice Notes
 * - Reply quotes, emoji reactions, and ✓✓ read receipts
 */
export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { startCall } = useCall();
  const currentUserId = user?.id ?? "";
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replyingTo, setReplyingTo] = useState<DirectMessage | null>(null);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
  const [composerFocused, setComposerFocused] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState("");
  const [savingMsgEdit, setSavingMsgEdit] = useState(false);

  // Free Google Translation state (backed by Supabase translate-message Edge Function)
  const [translateMenuOpen, setTranslateMenuOpen] = useState(false);
  const [langSearch, setLangSearch] = useState("");
  const [targetLang, setTargetLang] = useState<string>(() => {
    if (Platform.OS === "web" && typeof localStorage !== "undefined") {
      return localStorage.getItem(LANG_STORAGE_KEY) || "en";
    }
    return "en";
  });
  const [autoTranslate, setAutoTranslate] = useState<boolean>(() => {
    if (Platform.OS === "web" && typeof localStorage !== "undefined") {
      return localStorage.getItem(AUTO_TR_STORAGE_KEY) === "1";
    }
    return false;
  });
  const [translations, setTranslations] = useState<Record<string, TranslatedEntry>>({});
  const [showOriginalMap, setShowOriginalMap] = useState<Record<string, boolean>>({});
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});
  const translationInFlightRef = useRef<Set<string>>(new Set());

  const filteredLanguages = langSearch.trim()
    ? TRANSLATE_LANGUAGES.filter(
        (l) =>
          l.label.toLowerCase().includes(langSearch.trim().toLowerCase()) ||
          l.native.toLowerCase().includes(langSearch.trim().toLowerCase()) ||
          l.code.toLowerCase().includes(langSearch.trim().toLowerCase())
      )
    : TRANSLATE_LANGUAGES;

  const updateTargetLang = (code: string) => {
    setTargetLang(code);
    if (Platform.OS === "web" && typeof localStorage !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, code);
    }
  };

  const toggleAutoTranslate = () => {
    setAutoTranslate((prev) => {
      const next = !prev;
      if (Platform.OS === "web" && typeof localStorage !== "undefined") {
        localStorage.setItem(AUTO_TR_STORAGE_KEY, next ? "1" : "0");
      }
      return next;
    });
  };

  // Voice Note recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);

  const { data, isLoading } = useQuery({
    queryKey: ["conversation", conversationId, currentUserId],
    queryFn: () => fetchConversationDetail(conversationId || "", currentUserId || null),
    enabled: Boolean(conversationId) && Boolean(currentUserId),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const conversation = data?.conversation ?? null;
  const allMessages = data?.messages ?? [];
  const messages = searchQuery.trim()
    ? allMessages.filter((m) =>
        m.content?.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : allMessages;

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && conversation?.other_user.display_name) {
      document.title = `${conversation.other_user.display_name} — Messages`;
    }
  }, [conversation?.other_user.display_name]);

  // Supabase Realtime subscription for instant DM delivery & read receipts
  useEffect(() => {
    if (!supabase || !conversationId) return;
    const channel = supabase
      .channel(`dm-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["conversation", conversationId],
          });
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || !conversationId || !currentUserId || sending) return;
    setSending(true);
    try {
      await sendDirectMessage({
        conversationId,
        senderId: currentUserId,
        content: trimmed,
        replyToId: replyingTo?.id ?? null,
      });
      setText("");
      setReplyingTo(null);
      await queryClient.invalidateQueries({
        queryKey: ["conversation", conversationId],
      });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } finally {
      setSending(false);
    }
  };

  const handleSendGif = async (item: SelectedGiphyItem) => {
    if (!conversationId || !currentUserId || sending) return;
    setSending(true);
    try {
      await sendDirectMessage({
        conversationId,
        senderId: currentUserId,
        content: "",
        mediaUrl: item.url,
        messageType: item.kind === "stickers" ? "sticker" : "gif",
      });
      await queryClient.invalidateQueries({
        queryKey: ["conversation", conversationId],
      });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } finally {
      setSending(false);
    }
  };

  const handleAttachMedia = () => {
    if (Platform.OS !== "web" || typeof document === "undefined" || !currentUserId || !conversationId) {
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,video/mp4,video/webm";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const isVideo = file.type.startsWith("video/");
      setSending(true);
      try {
        const up = await uploadPostMedia(currentUserId, {
          file,
          uri: URL.createObjectURL(file),
          kind: isVideo ? "video" : "image",
          mimeType: file.type,
        });
        await sendDirectMessage({
          conversationId,
          senderId: currentUserId,
          content: "",
          mediaUrl: up.url,
          messageType: isVideo ? "video" : "image",
        });
        await queryClient.invalidateQueries({
          queryKey: ["conversation", conversationId],
        });
        await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      } catch (err) {
        if (Platform.OS === "web") {
          window.alert(err instanceof Error ? err.message : "Could not send media.");
        }
      } finally {
        setSending(false);
      }
    };
    input.click();
  };

  const handleToggleVoice = async () => {
    if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || !supabase || !currentUserId || !conversationId) {
      return;
    }
    if (isRecording) {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
      const chosen = candidates.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = chosen
        ? new MediaRecorder(stream, { mimeType: chosen })
        : new MediaRecorder(stream);
      recordChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      recorder.ondataavailable = (ev) => {
        if (ev.data?.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const actualMime = recorder.mimeType || chosen || "audio/webm";
        const uploadMime = actualMime.split(";")[0] || "audio/webm";
        const ext = uploadMime.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(recordChunksRef.current, { type: actualMime });
        if (blob.size < 100) return;
        setSending(true);
        try {
          const path = `${currentUserId}/dm-${Date.now()}.${ext}`;
          const { error: upErr } = await supabase!.storage
            .from("post-media")
            .upload(path, blob, { contentType: uploadMime });
          if (upErr) throw upErr;
          const { data: pub } = supabase!.storage.from("post-media").getPublicUrl(path);
          await sendDirectMessage({
            conversationId,
            senderId: currentUserId,
            content: "",
            mediaUrl: pub.publicUrl,
            messageType: "audio",
          });
          await queryClient.invalidateQueries({
            queryKey: ["conversation", conversationId],
          });
        } finally {
          setSending(false);
          setRecordSeconds(0);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 400);
    } catch {
      if (Platform.OS === "web") {
        window.alert("Allow microphone access to send a voice note.");
      }
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (!currentUserId) return;
    await toggleMessageReaction(messageId, emoji, currentUserId);
    setActiveReactionMsgId(null);
    await queryClient.invalidateQueries({
      queryKey: ["conversation", conversationId],
    });
  };

  const handleSaveMsgEdit = async (messageId: string) => {
    const trimmed = editingMsgText.trim();
    if (!trimmed || savingMsgEdit) return;
    setSavingMsgEdit(true);
    try {
      await updateDirectMessage(messageId, trimmed);
      setEditingMsgId(null);
      setEditingMsgText("");
      await queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not edit message.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Edit failed", msg);
    } finally {
      setSavingMsgEdit(false);
    }
  };

  const executeDeleteMsg = async (messageId: string) => {
    try {
      await deleteDirectMessage(messageId);
      setActiveReactionMsgId(null);
      await queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not delete message.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Delete failed", msg);
    }
  };

  const handleDeleteMsg = (messageId: string) => {
    if (Platform.OS === "web") {
      if (window.confirm("Delete this message? This cannot be undone.")) {
        void executeDeleteMsg(messageId);
      }
      return;
    }
    Alert.alert("Delete message?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void executeDeleteMsg(messageId) },
    ]);
  };

  const handleBlockFromChat = async () => {
    setMenuOpen(false);
    if (!currentUserId || !conversation?.other_user.id) return;
    if (Platform.OS === "web") {
      if (
        !window.confirm(
          `Block @${conversation.other_user.username}? Neither of you will see each other's posts, comments, videos, or messages.`
        )
      ) {
        return;
      }
    }
    try {
      await blockUser(currentUserId, conversation.other_user.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["conversations"] }),
        queryClient.invalidateQueries({ queryKey: ["pilot-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["blocked-users"] }),
      ]);
      router.replace("/(tabs)/messages");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not block user.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Block failed", msg);
    }
  };

  const handleReport = async () => {
    setMenuOpen(false);
    if (!supabase || !currentUserId || !conversation?.other_user.id) return;
    const reason =
      Platform.OS === "web"
        ? window.prompt("Why are you reporting this user? (optional)") || "Reported from direct messages"
        : "Reported from direct messages";
    try {
      await supabase.from("user_reports").insert({
        reporter_id: currentUserId,
        reported_user_id: conversation.other_user.id,
        conversation_id: conversationId || null,
        reason: reason.trim().slice(0, 500) || "Reported from direct messages",
      });
    } catch {
      // Non-blocking alert below
    }
    const msg = "Thanks — this report has been sent to Postrama admins for review.";
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("Reported", msg);
  };

  const translateSingleMessage = async (
    msg: DirectMessage,
    lang = targetLang,
    showErrors = false
  ) => {
    if (!supabase || !msg.content?.trim()) return;
    const cacheKey = `${msg.id}:${lang}`;
    if (translations[cacheKey] || translationInFlightRef.current.has(cacheKey)) return;

    translationInFlightRef.current.add(cacheKey);
    setTranslatingIds((prev) => ({ ...prev, [msg.id]: true }));
    try {
      const { data: res, error } = await supabase.functions.invoke("translate-message", {
        body: { text: msg.content, targetLang: lang },
      });
      if (error || !res?.translatedText) {
        if (showErrors) {
          const msgErr = res?.error || error?.message || "Translation unavailable right now.";
          if (Platform.OS === "web") window.alert(msgErr);
          else Alert.alert("Translate failed", msgErr);
        }
        return;
      }
      setTranslations((prev) => ({
        ...prev,
        [cacheKey]: {
          text: String(res.translatedText),
          sourceLang: String(res.detectedSourceLang || "auto"),
        },
      }));
      setShowOriginalMap((prev) => ({ ...prev, [msg.id]: false }));
    } catch (err) {
      if (showErrors) {
        const msgErr = err instanceof Error ? err.message : "Translation failed.";
        if (Platform.OS === "web") window.alert(msgErr);
        else Alert.alert("Translate failed", msgErr);
      }
    } finally {
      translationInFlightRef.current.delete(cacheKey);
      setTranslatingIds((prev) => {
        const next = { ...prev };
        delete next[msg.id];
        return next;
      });
    }
  };

  // On native fallback only (web uses IntersectionObserver to translate ONLY messages visible on screen!)
  useEffect(() => {
    if (Platform.OS === "web" || !autoTranslate || !currentUserId) return;
    const incoming = allMessages.filter(
      (m) => m.sender_id !== currentUserId && Boolean(m.content?.trim())
    );
    incoming.slice(-6).forEach((m) => {
      const cacheKey = `${m.id}:${targetLang}`;
      if (!translations[cacheKey] && !translationInFlightRef.current.has(cacheKey)) {
        void translateSingleMessage(m, targetLang, false);
      }
    });
  }, [autoTranslate, targetLang, allMessages, currentUserId]);

  // Shared web IntersectionObserver: translates ONLY incoming messages visible inside the scroll viewport
  const visibleMsgCallbackRef = useRef<(msgId: string) => void>(() => {});
  visibleMsgCallbackRef.current = (msgId: string) => {
    if (!autoTranslate || !currentUserId) return;
    const msg = allMessages.find((m) => m.id === msgId);
    if (!msg || msg.sender_id === currentUserId || !msg.content?.trim()) return;
    const cacheKey = `${msg.id}:${targetLang}`;
    if (!translations[cacheKey] && !translationInFlightRef.current.has(cacheKey)) {
      void translateSingleMessage(msg, targetLang, false);
    }
  };

  const observerRef = useRef<IntersectionObserver | null>(null);
  const msgNodesRef = useRef<Map<string, Element>>(new Map());

  useEffect(() => {
    if (Platform.OS !== "web" || typeof IntersectionObserver === "undefined") return;
    if (!autoTranslate) {
      observerRef.current?.disconnect();
      observerRef.current = null;
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = (entry.target as HTMLElement).dataset?.msgId;
          if (id) visibleMsgCallbackRef.current(id);
        }
      },
      { threshold: 0.1 }
    );
    observerRef.current = obs;
    // Immediately observe all mounted message nodes currently on screen
    msgNodesRef.current.forEach((el) => obs.observe(el));
    return () => {
      obs.disconnect();
      if (observerRef.current === obs) observerRef.current = null;
    };
  }, [autoTranslate, targetLang]);

  const registerMsgNode = (msgId: string, node: any) => {
    if (Platform.OS !== "web") return;
    const prev = msgNodesRef.current.get(msgId);
    if (prev && prev !== node) {
      observerRef.current?.unobserve(prev);
    }
    if (node) {
      if (node.dataset) node.dataset.msgId = msgId;
      msgNodesRef.current.set(msgId, node);
      observerRef.current?.observe(node);
    } else {
      msgNodesRef.current.delete(msgId);
    }
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: "#000000" }}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderBottomWidth: 1,
          borderBottomColor: "#1f1f22",
          paddingHorizontal: 14,
          paddingVertical: 10,
          backgroundColor: "#000000",
        }}
      >
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/messages")
          }
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: "#131315",
            borderWidth: 1.2,
            borderColor: "#2e2c2a",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ArrowLeft size={17} color="#f5f0e6" />
        </Pressable>

        <Avatar
          size="sm"
          src={conversation?.other_user.avatar_url}
          fallback={conversation?.other_user.display_name || "U"}
        />

        <Pressable
          onPress={() => {
            if (conversation?.other_user.username) {
              router.push({
                pathname: "/profile/[username]",
                params: { username: conversation.other_user.username },
              });
            }
          }}
          style={{ flex: 1 }}
        >
          <Text numberOfLines={1} style={{ fontSize: 14.5, fontWeight: "800", color: "#ffffff" }}>
            {conversation?.other_user.display_name || "Conversation"}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontSize: 11,
              fontWeight: conversation?.is_online ? "700" : "400",
              color: conversation?.is_online ? "#10b981" : "#9e9890",
            }}
          >
            {conversation?.is_online
              ? "● Active now"
              : `@${conversation?.other_user.username || "member"}`}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setTranslateMenuOpen(true);
            setMenuOpen(false);
          }}
          accessibilityLabel="Translation settings"
          style={{
            width: 34,
            height: 34,
            flexShrink: 0,
            borderRadius: 17,
            backgroundColor: autoTranslate ? "rgba(250,130,49,0.16)" : "#131315",
            borderWidth: 1,
            borderColor: translateMenuOpen || autoTranslate ? "#fa8231" : "#2e2c2a",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Languages size={15} color={translateMenuOpen || autoTranslate ? "#fa8231" : "#f5f0e6"} />
        </Pressable>

        {/* Translate Menu Modal (never clipped behind messages) */}
        <Modal
          visible={translateMenuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setTranslateMenuOpen(false)}
        >
          <Pressable
            onPress={() => setTranslateMenuOpen(false)}
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.45)",
              alignItems: "flex-end",
              justifyContent: "flex-start",
              paddingTop: 64,
              paddingRight: 14,
            }}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={{
                width: 240,
                borderRadius: 16,
                borderWidth: 1.4,
                borderColor: "#c8a34b",
                backgroundColor: "#131315",
                padding: 10,
                gap: 8,
              }}
            >
              <Pressable
                onPress={toggleAutoTranslate}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 10,
                  backgroundColor: autoTranslate ? "rgba(250,130,49,0.14)" : "#1b1b1e",
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                  Auto-translate
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    color: autoTranslate ? "#fa8231" : "#9e9890",
                  }}
                >
                  {autoTranslate ? "ON" : "OFF"}
                </Text>
              </Pressable>
              <TextInput
                value={langSearch}
                onChangeText={setLangSearch}
                placeholder="Search language (Hindi, Tamil...)"
                placeholderTextColor="#7a756f"
                style={{
                  backgroundColor: "#0a0a0c",
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  fontSize: 12.5,
                  color: "#f5f0e6",
                }}
              />
              <ScrollView style={{ maxHeight: 240 }}>
                {filteredLanguages.map((lang) => {
                  const selected = targetLang === lang.code;
                  return (
                    <Pressable
                      key={lang.code}
                      onPress={() => {
                        updateTargetLang(lang.code);
                        // Automatically enable viewport-only translation when picking a language
                        setAutoTranslate(true);
                        if (Platform.OS === "web" && typeof localStorage !== "undefined") {
                          localStorage.setItem(AUTO_TR_STORAGE_KEY, "1");
                        }
                        setShowOriginalMap({});
                        setTranslateMenuOpen(false);
                        setLangSearch("");
                      }}
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 7,
                        borderRadius: 8,
                        backgroundColor: selected ? "rgba(250,130,49,0.16)" : "transparent",
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: selected ? "800" : "500",
                          color: selected ? "#fa8231" : "#f5f0e6",
                        }}
                      >
                        {lang.label}{" "}
                        <Text style={{ fontSize: 11, color: "#9e9890" }}>{lang.native}</Text>
                      </Text>
                      <Text style={{ fontSize: 10, color: "#9e9890" }}>
                        {lang.code.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
                {filteredLanguages.length === 0 ? (
                  <Text style={{ fontSize: 11.5, color: "#9e9890", padding: 8, textAlign: "center" }}>
                    No language matched
                  </Text>
                ) : null}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        {/* WhatsApp-style Audio & Video Call buttons */}
        <Pressable
          onPress={() => {
            if (!conversation?.other_user.id || !currentUserId) return;
            void startCall({
              callType: "audio",
              conversationId: conversationId || null,
              target: {
                userId: conversation.other_user.id,
                displayName: conversation.other_user.display_name,
                username: conversation.other_user.username,
                avatarUrl: conversation.other_user.avatar_url,
              },
            });
          }}
          accessibilityLabel="Audio call"
          style={{
            width: 32,
            height: 32,
            flexShrink: 0,
            borderRadius: 16,
            backgroundColor: "#131315",
            borderWidth: 1,
            borderColor: "#2e2c2a",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Phone size={14} color="#c8a34b" />
        </Pressable>

        <Pressable
          onPress={() => {
            if (!conversation?.other_user.id || !currentUserId) return;
            void startCall({
              callType: "video",
              conversationId: conversationId || null,
              target: {
                userId: conversation.other_user.id,
                displayName: conversation.other_user.display_name,
                username: conversation.other_user.username,
                avatarUrl: conversation.other_user.avatar_url,
              },
            });
          }}
          accessibilityLabel="Video call"
          style={{
            width: 32,
            height: 32,
            flexShrink: 0,
            borderRadius: 16,
            backgroundColor: "#131315",
            borderWidth: 1,
            borderColor: "#2e2c2a",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Video size={14} color="#fa8231" />
        </Pressable>

        <Pressable
          onPress={() => setMenuOpen(true)}
          accessibilityLabel="More options"
          style={{
            width: 34,
            height: 34,
            flexShrink: 0,
            borderRadius: 17,
            backgroundColor: "#131315",
            borderWidth: 1,
            borderColor: menuOpen || searchOpen ? "#fa8231" : "#2e2c2a",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MoreVertical size={15} color={menuOpen || searchOpen ? "#fa8231" : "#f5f0e6"} />
        </Pressable>
      </View>

      {/* 3-Dots More Options Modal (never clipped behind messages) */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          onPress={() => setMenuOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.45)",
            alignItems: "flex-end",
            justifyContent: "flex-start",
            paddingTop: 64,
            paddingRight: 14,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: 190,
              borderRadius: 16,
              borderWidth: 1.4,
              borderColor: "#c8a34b",
              backgroundColor: "#131315",
              padding: 6,
              gap: 2,
            }}
          >
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                setSearchOpen((v) => !v);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                padding: 10,
                borderRadius: 10,
              }}
            >
              <Search size={14} color="#f5f0e6" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#f5f0e6" }}>
                {searchOpen ? "Hide search" : "Search messages"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                void handleBlockFromChat();
              }}
              style={{ padding: 10, borderRadius: 10 }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#fca5a5" }}>
                Block user
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                handleReport();
              }}
              style={{ padding: 10, borderRadius: 10 }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#fca5a5" }}>
                Report / Flag
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMenuOpen(false)}
              style={{ padding: 10, borderRadius: 10 }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#9e9890" }}>
                Close
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Clean Sub-Header Translate Bar (like the inspiration screenshot) */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 14,
          paddingVertical: 7,
          borderBottomWidth: 1,
          borderBottomColor: "#141416",
          backgroundColor: "#050506",
        }}
      >
        <Pressable
          onPress={() => {
            if (autoTranslate) {
              setAutoTranslate(false);
              if (Platform.OS === "web" && typeof localStorage !== "undefined") {
                localStorage.setItem(AUTO_TR_STORAGE_KEY, "0");
              }
              const nextOrig: Record<string, boolean> = {};
              allMessages.forEach((m) => {
                nextOrig[m.id] = true;
              });
              setShowOriginalMap(nextOrig);
            } else {
              setAutoTranslate(true);
              if (Platform.OS === "web" && typeof localStorage !== "undefined") {
                localStorage.setItem(AUTO_TR_STORAGE_KEY, "1");
              }
              setShowOriginalMap({});
            }
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
        >
          <Languages size={14} color={autoTranslate ? "#fa8231" : "#f5f0e6"} />
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: "700",
              color: autoTranslate ? "#fa8231" : "#e5e0d8",
            }}
          >
            {autoTranslate
              ? "Show Original"
              : `Translate all to ${
                  TRANSLATE_LANGUAGES.find((l) => l.code === targetLang)?.label ??
                  targetLang.toUpperCase()
                }`}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setTranslateMenuOpen(true);
            setMenuOpen(false);
          }}
          accessibilityLabel="Choose translation language"
          hitSlop={8}
          style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}
        >
          <Text style={{ fontSize: 14, fontWeight: "900", color: "#9e9890", letterSpacing: 1 }}>
            •••
          </Text>
        </Pressable>
      </View>

      {searchOpen ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderBottomColor: "#1f1f22",
            backgroundColor: "#0a0a0b",
          }}
        >
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search in chat..."
            placeholderTextColor="#6e6a64"
            style={{
              flex: 1,
              borderRadius: 999,
              backgroundColor: "#131315",
              paddingHorizontal: 12,
              paddingVertical: 6,
              fontSize: 16,
              color: "#f5f0e6",
            }}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <X size={15} color="#9e9890" />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#fa8231" />
          </View>
        ) : (
          <View style={{ flex: 1, position: "relative", backgroundColor: "#000000" }}>
            {/* Subtle hand-drawn chalk doodle background matching Idea 2 mockup */}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                opacity: 0.22,
              }}
            >
              <Svg width="100%" height="100%" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
                {/* Faint stars & sparkles */}
                <Path d="M42 78 L46 66 L50 78 L62 82 L50 86 L46 98 L42 86 L30 82 Z" stroke="#c8a34b" strokeWidth={1.1} fill="none" />
                <Path d="M292 118 L296 102 L300 118 L316 122 L300 126 L296 142 L292 126 L276 122 Z" stroke="#c8a34b" strokeWidth={1.2} fill="none" />
                <Path d="M110 155 L112 148 L114 155 L121 157 L114 159 L112 166 L110 159 L103 157 Z" stroke="#9e9890" strokeWidth={1} fill="none" />
                <Path d="M250 310 L252 303 L254 310 L261 312 L254 314 L252 321 L250 314 L243 312 Z" stroke="#9e9890" strokeWidth={1} fill="none" />
                <Path d="M78 440 L82 426 L86 440 L100 444 L86 448 L82 462 L78 448 L64 444 Z" stroke="#c8a34b" strokeWidth={1.1} fill="none" />
                <Path d="M298 510 L302 496 L306 510 L320 514 L306 518 L302 532 L298 518 L284 514 Z" stroke="#9e9890" strokeWidth={1} fill="none" />
                {/* Squiggles & small circles */}
                <Path d="M312 64 C324 58 332 72 322 80 C316 85 326 94 338 88" stroke="#9e9890" strokeWidth={1.1} fill="none" />
                <Path d="M24 510 C38 502 46 520 34 528 C26 534 40 546 52 538" stroke="#c8a34b" strokeWidth={1.1} fill="none" />
                <Path d="M300 265 C312 256 322 270 312 280 C306 286 318 298 330 292" stroke="#c8a34b" strokeWidth={1} fill="none" />
                <Circle cx={175} cy={92} r={3.5} stroke="#9e9890" strokeWidth={1} fill="none" />
                <Circle cx={48} cy={290} r={2.5} stroke="#c8a34b" strokeWidth={1} fill="none" />
                <Circle cx={208} cy={410} r={3} stroke="#9e9890" strokeWidth={1} fill="none" />
              </Svg>
            </View>
            <ScrollView
              ref={scrollRef}
              className="flex-1"
              contentContainerStyle={{ padding: 14, gap: 14 }}
              onContentSizeChange={() =>
                scrollRef.current?.scrollToEnd({ animated: false })
              }
            >
            {messages.length === 0 ? (
              <Text style={{ textAlign: "center", color: "#6e6a64", fontSize: 13, paddingVertical: 32 }}>
                Say hello to start the conversation!
              </Text>
            ) : (
              messages.map((msg) => {
                const isMine = msg.sender_id === currentUserId;
                const quoted = msg.reply_to_id
                  ? allMessages.find((m) => m.id === msg.reply_to_id)
                  : null;
                const reactionEntries = Object.entries(msg.reactions ?? {}).filter(
                  ([, users]) => users.length > 0
                );

                return (
                  <View
                    key={msg.id}
                    ref={(node) => registerMsgNode(msg.id, node)}
                    style={{
                      maxWidth: "82%",
                      alignSelf: isMine ? "flex-end" : "flex-start",
                      alignItems: isMine ? "flex-end" : "flex-start",
                    }}
                  >
                    <View style={{ position: "relative" }}>
                      <Pressable
                        onPress={() => {
                          if (activeReactionMsgId === msg.id) {
                            setActiveReactionMsgId(null);
                            return;
                          }
                          if (!msg.content?.trim()) {
                            setActiveReactionMsgId(msg.id);
                            return;
                          }
                          const ck = `${msg.id}:${targetLang}`;
                          if (translations[ck]) {
                            setShowOriginalMap((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }));
                          } else {
                            void translateSingleMessage(msg, targetLang, true);
                          }
                        }}
                        onLongPress={() =>
                          setActiveReactionMsgId((prev) =>
                            prev === msg.id ? null : msg.id
                          )
                        }
                        delayLongPress={280}
                        {...(Platform.OS === "web"
                          ? ({
                              onContextMenu: (e: any) => {
                                e?.preventDefault?.();
                                setActiveReactionMsgId((prev) =>
                                  prev === msg.id ? null : msg.id
                                );
                              },
                            } as Record<string, unknown>)
                          : {})}
                        style={{
                          borderRadius: 18,
                          backgroundColor: isMine ? "#fa8231" : "#131315",
                          borderWidth: isMine ? 1.8 : 1.5,
                          borderColor: isMine ? "#f5f0e6" : "#c8a34b",
                          paddingHorizontal: 15,
                          paddingVertical: 10,
                          ...(Platform.OS === "web"
                            ? ({
                                boxShadow: isMine
                                  ? "3px 3px 0px rgba(245,240,230,0.35)"
                                  : "2px 2px 0px rgba(200,163,75,0.28)",
                              } as Record<string, unknown>)
                            : {}),
                        }}
                      >
                      {quoted ? (
                        <View
                          style={{
                            marginBottom: 6,
                            borderLeftWidth: 3,
                            borderLeftColor: "#c8a34b",
                            backgroundColor: isMine
                              ? "#131315"
                              : "rgba(200,163,75,0.12)",
                            borderRadius: 8,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 11.5,
                              fontWeight: "600",
                              color: isMine ? "#f5f0e6" : "#d8d2c8",
                            }}
                          >
                            {quoted.content || "Media"}
                          </Text>
                        </View>
                      ) : null}

                      {msg.media_url ? (
                        msg.message_type === "audio" && Platform.OS === "web" ? (
                          React.createElement("audio", {
                            src: msg.media_url,
                            controls: true,
                            preload: "auto",
                            style: { width: 220, height: 36, display: "block" },
                          })
                        ) : msg.message_type === "video" && Platform.OS === "web" ? (
                          React.createElement("video", {
                            src: msg.media_url,
                            controls: true,
                            playsInline: true,
                            style: {
                              width: "100%",
                              maxWidth: 260,
                              maxHeight: 320,
                              objectFit: "contain",
                              borderRadius: 12,
                              display: "block",
                              backgroundColor: "#000000",
                              marginBottom: msg.content ? 6 : 0,
                            },
                          })
                        ) : Platform.OS === "web" ? (
                          React.createElement("img", {
                            src: msg.media_url,
                            alt: msg.content || msg.message_type || "media",
                            style: {
                              width: msg.message_type === "sticker" ? 132 : "auto",
                              maxWidth: msg.message_type === "sticker" ? 132 : 260,
                              maxHeight: msg.message_type === "sticker" ? 132 : 340,
                              height: "auto",
                              objectFit: "contain",
                              borderRadius: 12,
                              display: "block",
                              marginBottom: msg.content ? 6 : 0,
                            },
                          })
                        ) : (
                          <Image
                            source={{ uri: msg.media_url }}
                            style={{
                              width: msg.message_type === "sticker" ? 132 : 240,
                              height: msg.message_type === "sticker" ? 132 : 220,
                              borderRadius: 12,
                              marginBottom: msg.content ? 6 : 0,
                            }}
                            resizeMode="contain"
                          />
                        )
                      ) : null}

                      {msg.content ? (() => {
                        if (editingMsgId === msg.id) {
                          return (
                            <View style={{ gap: 8, minWidth: 180 }}>
                              <TextInput
                                value={editingMsgText}
                                onChangeText={setEditingMsgText}
                                multiline
                                autoFocus
                                style={{
                                  backgroundColor: isMine ? "rgba(0,0,0,0.16)" : "#0a0a0c",
                                  borderWidth: 1,
                                  borderColor: isMine ? "#111111" : "#c8a34b",
                                  borderRadius: 10,
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                  fontSize: 14,
                                  color: isMine ? "#111111" : "#f5f0e6",
                                }}
                              />
                              <View style={{ flexDirection: "row", gap: 6 }}>
                                <Pressable
                                  onPress={() => void handleSaveMsgEdit(msg.id)}
                                  disabled={savingMsgEdit || !editingMsgText.trim()}
                                  style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 4,
                                    borderRadius: 8,
                                    backgroundColor: "#111111",
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                  }}
                                >
                                  <Check size={12} color="#f5f0e6" />
                                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#f5f0e6" }}>
                                    {savingMsgEdit ? "Saving..." : "Save"}
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={() => {
                                    setEditingMsgId(null);
                                    setEditingMsgText("");
                                  }}
                                  style={{
                                    borderRadius: 8,
                                    backgroundColor: "rgba(0,0,0,0.22)",
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                  }}
                                >
                                  <Text style={{ fontSize: 11.5, fontWeight: "600", color: isMine ? "#111111" : "#f5f0e6" }}>
                                    Cancel
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          );
                        }
                        const cacheKey = `${msg.id}:${targetLang}`;
                        const tr = translations[cacheKey];
                        const showingOriginal = Boolean(showOriginalMap[msg.id]);
                        const sameLang =
                          tr && tr.sourceLang.toLowerCase() === targetLang.toLowerCase();
                        const showTranslated = Boolean(tr && !showingOriginal && !sameLang);
                        const isTranslating = Boolean(translatingIds[msg.id]);

                        return (
                          <View style={{ gap: 4 }}>
                            <Text
                              style={{
                                fontSize: 15,
                                lineHeight: 21,
                                fontWeight: isMine ? "600" : "400",
                                color: isMine ? "#111111" : "#f5f0e6",
                              }}
                            >
                              {showTranslated ? tr.text : msg.content}
                            </Text>
                            {isTranslating ? (
                              <Text style={{ fontSize: 10.5, color: isMine ? "rgba(17,17,17,0.7)" : "#9e9890" }}>
                                Translating…
                              </Text>
                            ) : tr && !sameLang ? (
                              <Pressable
                                onPress={() =>
                                  setShowOriginalMap((prev) => ({
                                    ...prev,
                                    [msg.id]: !showingOriginal,
                                  }))
                                }
                                style={{
                                  alignSelf: "flex-start",
                                  marginTop: 2,
                                  borderRadius: 999,
                                  borderWidth: 1,
                                  borderColor: isMine ? "rgba(17,17,17,0.45)" : "#c8a34b",
                                  backgroundColor: isMine ? "rgba(0,0,0,0.12)" : "rgba(200,163,75,0.12)",
                                  paddingHorizontal: 8,
                                  paddingVertical: 2,
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: "600",
                                    color: isMine ? "#111111" : "#c8a34b",
                                  }}
                                >
                                  {showingOriginal
                                    ? `Show ${targetLang.toUpperCase()} translation`
                                    : `Translated from ${tr.sourceLang.toUpperCase()} ✨`}
                                </Text>
                              </Pressable>
                            ) : null}
                          </View>
                        );
                      })() : null}
                      </Pressable>
                      {/* Hand-drawn SVG speech bubble tail */}
                      <View
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          bottom: -8,
                          ...(isMine ? { right: 12 } : { left: 12 }),
                        }}
                      >
                        <Svg width={14} height={10} viewBox="0 0 14 10">
                          {isMine ? (
                            <Path
                              d="M0 0 L12 0 C11 5 11 8 13 10 C8 8 4 5 0 0 Z"
                              fill="#fa8231"
                              stroke="#f5f0e6"
                              strokeWidth={1.6}
                            />
                          ) : (
                            <Path
                              d="M14 0 L2 0 C3 5 3 8 1 10 C6 8 10 5 14 0 Z"
                              fill="#131315"
                              stroke="#c8a34b"
                              strokeWidth={1.4}
                            />
                          )}
                        </Svg>
                      </View>
                    </View>

                    {reactionEntries.length > 0 ? (
                      <View style={{ flexDirection: "row", gap: 4, marginTop: 4 }}>
                        {reactionEntries.map(([emoji, users]) => (
                          <Pressable
                            key={emoji}
                            onPress={() => void handleReact(msg.id, emoji)}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 4,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: "#2e2c2a",
                              backgroundColor: "#131315",
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                            }}
                          >
                            <Text style={{ fontSize: 11 }}>{emoji}</Text>
                            <Text style={{ fontSize: 10, fontWeight: "700", color: "#c8c2b8" }}>
                              {users.length}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}

                    {activeReactionMsgId === msg.id ? (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          marginTop: 4,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: "#2e2c2a",
                          backgroundColor: "#131315",
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                        }}
                      >
                        {QUICK_REACTIONS.map((emoji) => (
                          <Pressable key={emoji} onPress={() => void handleReact(msg.id, emoji)}>
                            <Text style={{ fontSize: 15 }}>{emoji}</Text>
                          </Pressable>
                        ))}
                        <Pressable
                          onPress={() => {
                            setReplyingTo(msg);
                            setActiveReactionMsgId(null);
                          }}
                          style={{
                            marginLeft: 4,
                            paddingLeft: 8,
                            borderLeftWidth: 1,
                            borderLeftColor: "#2e2c2a",
                          }}
                        >
                          <Reply size={14} color="#fa8231" />
                        </Pressable>
                        {msg.content?.trim() ? (
                          <Pressable
                            onPress={() => {
                              setActiveReactionMsgId(null);
                              void translateSingleMessage(msg, targetLang, true);
                            }}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 4,
                              marginLeft: 4,
                              paddingLeft: 8,
                              borderLeftWidth: 1,
                              borderLeftColor: "#2e2c2a",
                            }}
                          >
                            <Languages size={13} color="#c8a34b" />
                            <Text style={{ fontSize: 11, fontWeight: "700", color: "#c8a34b" }}>
                              Translate
                            </Text>
                          </Pressable>
                        ) : null}
                        {isMine && msg.content?.trim() ? (
                          <Pressable
                            onPress={() => {
                              setEditingMsgId(msg.id);
                              setEditingMsgText(msg.content);
                              setActiveReactionMsgId(null);
                            }}
                            accessibilityLabel="Edit message"
                            style={{
                              marginLeft: 4,
                              paddingLeft: 8,
                              borderLeftWidth: 1,
                              borderLeftColor: "#2e2c2a",
                            }}
                          >
                            <Pencil size={13} color="#f5f0e6" />
                          </Pressable>
                        ) : null}
                        {isMine ? (
                          <Pressable
                            onPress={() => handleDeleteMsg(msg.id)}
                            accessibilityLabel="Delete message"
                            style={{
                              marginLeft: 4,
                              paddingLeft: 8,
                              borderLeftWidth: 1,
                              borderLeftColor: "#2e2c2a",
                            }}
                          >
                            <Trash2 size={13} color="#fca5a5" />
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}

                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}>
                      <Text style={{ fontSize: 10, color: "#78736c" }}>
                        {formatRelativeTime(msg.created_at)}
                        {msg.edited_at ? " · edited" : ""}
                      </Text>
                      {isMine && msg.is_read ? (
                        <CheckCheck size={12} color="#fa8231" />
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
          </View>
        )}

        {/* Composer: Write message on extreme LEFT; expands to full width with Send when focused/typing; Attach/GIF/Voice on RIGHT when idle */}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#1f1f22",
            backgroundColor: "#000000",
            paddingHorizontal: 14,
            paddingTop: 8,
            paddingBottom: Platform.OS === "web" ? 18 : 10,
            gap: 6,
          }}
        >
          {replyingTo ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: 12,
                backgroundColor: "rgba(250,130,49,0.12)",
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, color: "#fa8231" }}>
                Replying: {replyingTo.content || "Media"}
              </Text>
              <Pressable onPress={() => setReplyingTo(null)}>
                <X size={14} color="#fa8231" />
              </Pressable>
            </View>
          ) : null}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <TextInput
              value={text}
              onChangeText={setText}
              onFocus={() => setComposerFocused(true)}
              onBlur={() => setComposerFocused(false)}
              placeholder={
                isRecording ? `Recording ${recordSeconds}s...` : "Write a message..."
              }
              placeholderTextColor={isRecording ? "#fca5a5" : "#6e6a64"}
              onSubmitEditing={() => void handleSend()}
              style={{
                flex: 1,
                minWidth: 0,
                ...(composerFocused || text.trim().length > 0
                  ? {}
                  : { maxWidth: "56%" as const }),
                borderRadius: 999,
                borderWidth: 1.2,
                borderColor: isRecording
                  ? "#ef4444"
                  : composerFocused
                  ? "#fa8231"
                  : "#2e2c2a",
                backgroundColor: "#131315",
                paddingHorizontal: 14,
                paddingVertical: 9,
                fontSize: 15,
                color: "#f5f0e6",
              }}
            />

            {composerFocused || text.trim().length > 0 ? (
              <Pressable
                onPress={() => void handleSend()}
                disabled={!text.trim() || sending}
                accessibilityLabel="Send message"
                style={{
                  width: 38,
                  height: 38,
                  flexShrink: 0,
                  borderRadius: 12,
                  backgroundColor: text.trim() ? "#fa8231" : "#262523",
                  borderWidth: text.trim() ? 1.4 : 0,
                  borderColor: "#f5f0e6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#111111" />
                ) : (
                  <Send size={16} color={text.trim() ? "#111111" : "#78736c"} />
                )}
              </Pressable>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
                <Pressable
                  onPress={handleAttachMedia}
                  accessibilityLabel="Attach photo or video"
                  style={{
                    width: 34,
                    height: 34,
                    flexShrink: 0,
                    borderRadius: 17,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Paperclip size={14} color="#c8a34b" />
                </Pressable>

                <Pressable
                  onPress={() => setGifOpen(true)}
                  accessibilityLabel="Send GIF or sticker"
                  style={{
                    width: 34,
                    height: 34,
                    flexShrink: 0,
                    borderRadius: 17,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Sparkles size={14} color="#fa8231" />
                </Pressable>

                <Pressable
                  onPress={() => void handleToggleVoice()}
                  accessibilityLabel="Record voice note"
                  style={{
                    width: 34,
                    height: 34,
                    flexShrink: 0,
                    borderRadius: 17,
                    borderWidth: 1.2,
                    borderColor: isRecording ? "#ef4444" : "#2e2c2a",
                    backgroundColor: isRecording ? "rgba(239,68,68,0.2)" : "#131315",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {isRecording ? (
                    <Square size={13} color="#fca5a5" fill="#fca5a5" />
                  ) : (
                    <Mic size={14} color="#f5f0e6" />
                  )}
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      <GifPickerModal
        visible={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(item) => void handleSendGif(item)}
      />
    </SafeAreaView>
  );
}
