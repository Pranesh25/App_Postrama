import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import {
  AlertCircle,
  Image as ImageIcon,
  ListOrdered,
  Lock,
  Plus,
  Sparkles,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { GifPickerModal } from "@/components/media/GifPickerModal";
import { Avatar } from "@/components/ui/Avatar";
import { DoodleLoader } from "@/components/ui/DoodleLoader";
import { MAX_POST_MEDIA_BYTES, uploadPostMedia } from "@/lib/data/mediaUpload";
import { createPost } from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { getTierLimits } from "@/lib/utils/tierLimits";

const QUICK_EMOJIS = ["🚀", "🔥", "💡", "🎯", "✨", "👏", "🙌", "❤️"];

type SelectedMedia = {
  uri: string;
  kind: "image" | "video" | "gif";
  file?: Blob;
  mimeType?: string;
  sizeBytes?: number;
};

/**
 * OLED Black Doodled/Zine post composer with a single unified Media button
 * (photo or video) right below the text box.
 */
export default function ComposePostScreen() {
  const queryClient = useQueryClient();
  const { user: currentUser, isAuthenticated } = useAuth();
  const userId = currentUser?.id ?? "";
  const tier = currentUser?.tier ?? "free";
  const tierLimits = getTierLimits(tier);
  const maxTextLength = tierLimits.maxTextLength;
  const canLockPosts = tierLimits.canLockPosts;

  const postingBannedUntil = currentUser?.postingBannedUntil
    ? new Date(currentUser.postingBannedUntil)
    : null;
  const isPostingBanned =
    postingBannedUntil !== null && postingBannedUntil > new Date();

  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [showPoll, setShowPoll] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPriceText, setUnlockPriceText] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "ok"; text: string } | null>(
    null
  );

  // Set crisp web browser tab title so /compose never stays stuck on "Postrama — Feed".
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "New Post — Postrama";
    }
  }, []);

  // Auto-dismiss inline notices after 6 seconds.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  // Revoke temporary blob object URLs on unmount/change.
  useEffect(() => {
    return () => {
      if (
        Platform.OS === "web" &&
        media?.uri &&
        media.uri.startsWith("blob:") &&
        typeof URL !== "undefined"
      ) {
        URL.revokeObjectURL(media.uri);
      }
    };
  }, [media?.uri]);

  const isOverLimit = maxTextLength !== Infinity && content.length > maxTextLength;
  const unlockPrice = unlockPriceText ? parseInt(unlockPriceText, 10) : null;
  const canSubmit =
    (content.trim().length > 0 || Boolean(media)) &&
    !submitting &&
    !isOverLimit &&
    !isPostingBanned;

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  // Unified Media picker: accepts photos AND videos in a single button.
  const handlePickMedia = async () => {
    setNotice(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime";
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) return;
          const isVideo = file.type.startsWith("video/");
          if (isVideo && file.size > MAX_POST_MEDIA_BYTES) {
            const mb = (file.size / (1024 * 1024)).toFixed(1);
            setNotice({
              kind: "error",
              text: `That video is ${mb} MB. Max allowed for posts is 10 MB.`,
            });
            return;
          }
          const objectUrl = URL.createObjectURL(file);
          setMedia({
            uri: objectUrl,
            kind: isVideo ? "video" : "image",
            file,
            mimeType: file.type,
            sizeBytes: file.size,
          });
        };
        input.click();
        return;
      }

      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice({
          kind: "error",
          text: "Allow photo & video library access to attach media.",
        });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        quality: tierLimits.imageQuality,
        allowsEditing: false,
      });
      if (!picked.canceled && picked.assets[0]) {
        const asset = picked.assets[0];
        const isVideo = asset.type === "video";
        if (isVideo && asset.fileSize && asset.fileSize > MAX_POST_MEDIA_BYTES) {
          const mb = (asset.fileSize / (1024 * 1024)).toFixed(1);
          setNotice({
            kind: "error",
            text: `That video is ${mb} MB. Max allowed for posts is 10 MB.`,
          });
          return;
        }
        setMedia({
          uri: asset.uri,
          kind: isVideo ? "video" : "image",
          mimeType: asset.mimeType ?? undefined,
          sizeBytes: asset.fileSize ?? undefined,
        });
      }
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not open media picker.",
      });
    }
  };

  const addPollOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions((prev) => [...prev, ""]);
    }
  };

  const updatePollOption = (idx: number, val: string) => {
    setPollOptions((prev) => prev.map((opt, i) => (i === idx ? val : opt)));
  };

  const removePollOption = (idx: number) => {
    if (pollOptions.length > 2) {
      setPollOptions((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handlePost = async () => {
    setNotice(null);
    if (!isAuthenticated) {
      Alert.alert("Sign in to post", "Sign in or create an account to publish.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign in",
          onPress: () =>
            router.push({ pathname: "/auth", params: { next: "/compose" } }),
        },
      ]);
      return;
    }
    if (isPostingBanned) {
      setNotice({
        kind: "error",
        text: `Posting restricted until ${postingBannedUntil!.toLocaleString()}.`,
      });
      return;
    }
    if (!content.trim() && !media) return;

    if (showPoll && pollOptions.filter((o) => o.trim()).length < 2) {
      setNotice({
        kind: "error",
        text: "Please add at least 2 poll options.",
      });
      return;
    }
    if (isOverLimit) {
      setNotice({
        kind: "error",
        text: `Content exceeds your ${maxTextLength.toLocaleString()} character limit.`,
      });
      return;
    }
    if (isLocked && canLockPosts && (!unlockPrice || unlockPrice < 10)) {
      setNotice({
        kind: "error",
        text: "Premium posts require a minimum unlock price of 10 credits.",
      });
      return;
    }

    setSubmitting(true);
    try {
      let mediaUrls: string[] | null = null;
      let mediaType: "image" | "video" | null = null;

      if (media) {
        if (media.kind === "gif") {
          mediaUrls = [media.uri];
          mediaType = "image";
        } else {
          const uploaded = await uploadPostMedia(userId, {
            file: media.file,
            uri: media.uri,
            kind: media.kind,
            mimeType: media.mimeType,
          });
          mediaUrls = [uploaded.url];
          mediaType = uploaded.mediaType;
        }
      }

      const res = await createPost({
        userId,
        title: title.trim() || null,
        content: content.trim(),
        isPoll: showPoll,
        pollOptions: showPoll ? pollOptions : [],
        mediaUrls,
        mediaType,
        isLocked: isLocked && canLockPosts,
        unlockPrice: isLocked && canLockPosts ? unlockPrice : null,
        previewText: isLocked && canLockPosts ? previewText : null,
      });

      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
      router.replace({
        pathname: "/post/[postId]",
        params: { postId: res.data.id },
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not create post.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Ring character counter math
  const hasFiniteLimit = Number.isFinite(maxTextLength);
  const ratio = hasFiniteLimit ? Math.min(1, content.length / maxTextLength) : 0;
  const ringCircumference = 56.5;
  const ringOffset = ringCircumference * (1 - ratio);
  const ringColor = isOverLimit
    ? "#ef4444"
    : ratio > 0.85
      ? "#c8a34b"
      : "#fa8231";

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: "#000000", position: "relative" }}
    >
      {/* Sparse doodled stars in outer OLED black margins */}
      <Svg
        width={64}
        height={64}
        viewBox="0 0 64 64"
        pointerEvents="none"
        style={{ position: "absolute", top: 68, left: 14, opacity: 0.32 }}
      >
        <Path
          d="M22 10 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
          fill="#c8a34b"
        />
        <Circle
          cx={46}
          cy={44}
          r={4}
          fill="none"
          stroke="#fa8231"
          strokeWidth={1.4}
        />
      </Svg>
      <Svg
        width={76}
        height={40}
        viewBox="0 0 76 40"
        pointerEvents="none"
        style={{ position: "absolute", bottom: 26, right: 16, opacity: 0.28 }}
      >
        <Path
          d="M4 26 q12 -12 24 0 t24 0 t18 -6"
          fill="none"
          stroke="#e8dec8"
          strokeWidth={1.4}
          strokeLinecap="round"
        />
        <Path
          d="M60 4 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z"
          fill="#fa8231"
        />
      </Svg>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 14,
            paddingBottom: 40,
            alignItems: "center",
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ width: "100%", maxWidth: 600, gap: 14 }}>
            {/* Compact Top Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 2,
              }}
            >
              <Pressable
                onPress={handleClose}
                accessibilityLabel="Close composer"
                style={({ pressed }) => [
                  {
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    backgroundColor: "#131315",
                    borderWidth: 1.3,
                    borderColor: "#2e2c2a",
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  pressed && { opacity: 0.75 },
                ]}
              >
                <X size={18} color="#c8c2b8" />
              </Pressable>

              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: "#f5f0e6",
                    letterSpacing: -0.2,
                  }}
                >
                  New Post
                </Text>
                <Svg width={52} height={6} viewBox="0 0 52 6">
                  <Path
                    d="M2 3 Q8 0 14 3 T26 3 T38 3 T50 3"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>

              {/* Post button with zine offset gold shadow */}
              <View style={{ position: "relative" }}>
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: 2,
                    left: 2,
                    right: -2,
                    bottom: -2,
                    borderRadius: 999,
                    backgroundColor: canSubmit ? "#c8a34b" : "#2e2c2a",
                  }}
                />
                <Pressable
                  onPress={() => void handlePost()}
                  disabled={!canSubmit}
                  style={({ pressed }) => [
                    {
                      borderRadius: 999,
                      backgroundColor: canSubmit ? "#fa8231" : "#262523",
                      paddingHorizontal: 18,
                      paddingVertical: 8,
                      alignItems: "center",
                      justifyContent: "center",
                    },
                    pressed && canSubmit && { opacity: 0.88 },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "800",
                      color: canSubmit ? "#ffffff" : "#78736c",
                    }}
                  >
                    {submitting ? "Posting..." : "Post ✦"}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Ban Banner */}
            {isPostingBanned ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "rgba(239,68,68,0.45)",
                  backgroundColor: "rgba(239,68,68,0.12)",
                  padding: 12,
                }}
              >
                <AlertCircle size={16} color="#fca5a5" />
                <Text style={{ flex: 1, fontSize: 12, color: "#fca5a5" }}>
                  You are temporarily restricted from posting until{" "}
                  {postingBannedUntil!.toLocaleString()}.
                </Text>
              </View>
            ) : null}

            {/* Main Doodled / Zine Composer Card with Gold Hard-Offset Shadow */}
            <View style={{ position: "relative" }}>
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 4,
                  left: 4,
                  right: -4,
                  bottom: -4,
                  borderRadius: 26,
                  backgroundColor: "#c8a34b",
                }}
              />
              <View
                style={{
                  borderRadius: 24,
                  borderWidth: 1.5,
                  borderColor: "#2e2c2a",
                  backgroundColor: "#131315",
                  padding: 16,
                  gap: 14,
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {/* Author + Title + Draft Text Box */}
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  {/* Scribble-ring Avatar */}
                  <View
                    style={{
                      width: 46,
                      height: 46,
                      position: "relative",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Svg
                      viewBox="0 0 46 46"
                      width={46}
                      height={46}
                      style={{ position: "absolute", top: 0, left: 0 }}
                      pointerEvents="none"
                    >
                      <Path
                        d="M23 2 C36 2 44 11 43 24 C42 36 33 44 21 43 C10 42 2 33 3 20 C4 9 13 2.5 25 3"
                        fill="none"
                        stroke="#fa8231"
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                      <Path
                        d="M19 3 C32 2 43 12 41 25"
                        fill="none"
                        stroke="#c8a34b"
                        strokeWidth={1.2}
                        strokeDasharray="4 3"
                        strokeLinecap="round"
                      />
                    </Svg>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        overflow: "hidden",
                        backgroundColor: "#26201a",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Avatar
                        size="sm"
                        sizePx={36}
                        src={currentUser?.profile?.avatar_url}
                        fallback={
                          currentUser?.profile?.display_name ||
                          currentUser?.profile?.username ||
                          "P"
                        }
                      />
                    </View>
                  </View>

                  <View style={{ flex: 1, gap: 6 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <TextInput
                        value={title}
                        onChangeText={setTitle}
                        placeholder="Add a punchy title (optional)"
                        placeholderTextColor="#6e6a64"
                        style={{
                          flex: 1,
                          fontSize: 15,
                          fontWeight: "700",
                          color: "#f5f0e6",
                          paddingVertical: 2,
                        }}
                      />
                      <View
                        style={{
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: "rgba(200,163,75,0.38)",
                          backgroundColor: "rgba(200,163,75,0.12)",
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: "800",
                            color: "#c8a34b",
                            textTransform: "uppercase",
                            letterSpacing: 0.6,
                          }}
                        >
                          {tier}
                        </Text>
                      </View>
                    </View>

                    <TextInput
                      value={content}
                      onChangeText={setContent}
                      placeholder="What's on your mind? Use @ to mention or # for hashtags..."
                      placeholderTextColor="#78736c"
                      multiline
                      textAlignVertical="top"
                      autoFocus
                      style={{
                        minHeight: 118,
                        fontSize: 15.5,
                        lineHeight: 23,
                        color: isOverLimit ? "#fca5a5" : "#f5f0e6",
                        paddingVertical: 2,
                      }}
                    />
                  </View>
                </View>

                {/* Dashed divider right beneath the text box */}
                <View
                  style={{
                    borderBottomWidth: 1,
                    borderStyle: "dashed",
                    borderBottomColor: "#2e2c2a",
                  }}
                />

                {/* Action Pills DIRECTLY BELOW THE BOX (Unified Media + GIF + Poll + Emoji + Ring Counter) */}
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 }}>
                    <Pressable
                      onPress={() => void handlePickMedia()}
                      accessibilityLabel="Attach photo or video"
                      style={({ pressed }) => [
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          borderRadius: 999,
                          backgroundColor:
                            media && media.kind !== "gif"
                              ? "rgba(250,130,49,0.16)"
                              : "#0a0a0b",
                          borderWidth: 1.2,
                          borderColor:
                            media && media.kind !== "gif"
                              ? "#fa8231"
                              : "#2e2c2a",
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                        },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <ImageIcon size={15} color="#fa8231" strokeWidth={2.2} />
                      <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                        Media
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setGifOpen(true)}
                      accessibilityLabel="Add GIF or sticker"
                      style={({ pressed }) => [
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          borderRadius: 999,
                          backgroundColor:
                            media?.kind === "gif"
                              ? "rgba(200,163,75,0.16)"
                              : "#0a0a0b",
                          borderWidth: 1.2,
                          borderColor:
                            media?.kind === "gif" ? "#c8a34b" : "#2e2c2a",
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                        },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Sparkles size={15} color="#c8a34b" strokeWidth={2.2} />
                      <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                        GIF
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setShowPoll((v) => !v)}
                      accessibilityLabel="Toggle poll"
                      style={({ pressed }) => [
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          borderRadius: 999,
                          backgroundColor: showPoll
                            ? "rgba(250,130,49,0.16)"
                            : "#0a0a0b",
                          borderWidth: 1.2,
                          borderColor: showPoll ? "#fa8231" : "#2e2c2a",
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                        },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <ListOrdered
                        size={15}
                        color={showPoll ? "#fa8231" : "#e8dec8"}
                        strokeWidth={2.2}
                      />
                      <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                        Poll
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setShowEmojis((v) => !v)}
                      accessibilityLabel="Toggle quick emojis"
                      style={({ pressed }) => [
                        {
                          borderRadius: 999,
                          backgroundColor: showEmojis
                            ? "rgba(250,130,49,0.16)"
                            : "#0a0a0b",
                          borderWidth: 1.2,
                          borderColor: showEmojis ? "#fa8231" : "#2e2c2a",
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                        },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Text style={{ fontSize: 13 }}>✨</Text>
                    </Pressable>
                  </View>

                  {/* Circular Ring Character Counter */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: "700",
                        color: isOverLimit ? "#fca5a5" : "#9e9890",
                      }}
                    >
                      {hasFiniteLimit
                        ? `${content.length}/${maxTextLength}`
                        : `${content.length}`}
                    </Text>
                    {hasFiniteLimit ? (
                      <Svg width={20} height={20} viewBox="0 0 24 24">
                        <Circle
                          cx={12}
                          cy={12}
                          r={9}
                          fill="none"
                          stroke="#262523"
                          strokeWidth={2.4}
                        />
                        <Circle
                          cx={12}
                          cy={12}
                          r={9}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth={2.4}
                          strokeDasharray={`${ringCircumference}`}
                          strokeDashoffset={`${ringOffset}`}
                          strokeLinecap="round"
                          transform="rotate(-90 12 12)"
                        />
                      </Svg>
                    ) : null}
                  </View>
                </View>

                {/* Inline Notice Banner (auto-dismisses after 6s + close button) */}
                {notice ? (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor:
                        notice.kind === "error"
                          ? "rgba(239,68,68,0.5)"
                          : "rgba(16,185,129,0.5)",
                      backgroundColor:
                        notice.kind === "error"
                          ? "rgba(239,68,68,0.14)"
                          : "rgba(16,185,129,0.14)",
                      paddingHorizontal: 11,
                      paddingVertical: 8,
                    }}
                  >
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 12,
                        fontWeight: "600",
                        color: notice.kind === "error" ? "#fca5a5" : "#6ee7b7",
                      }}
                    >
                      {notice.text}
                    </Text>
                    <Pressable
                      onPress={() => setNotice(null)}
                      accessibilityLabel="Dismiss message"
                      hitSlop={8}
                    >
                      <X
                        size={14}
                        color={notice.kind === "error" ? "#fca5a5" : "#6ee7b7"}
                      />
                    </Pressable>
                  </View>
                ) : null}

                {/* Expandable Quick Emoji Strip */}
                {showEmojis ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ flexDirection: "row", gap: 7 }}
                  >
                    {QUICK_EMOJIS.map((emoji) => (
                      <Pressable
                        key={emoji}
                        onPress={() => setContent((prev) => prev + emoji)}
                        style={({ pressed }) => [
                          {
                            width: 34,
                            height: 34,
                            borderRadius: 17,
                            borderWidth: 1,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#0a0a0b",
                            alignItems: "center",
                            justifyContent: "center",
                          },
                          pressed && { opacity: 0.7 },
                        ]}
                      >
                        <Text style={{ fontSize: 15 }}>{emoji}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}

                {/* Media Preview OR Compact Attach Slot right inside the card */}
                {media ? (
                  <View
                    style={{
                      position: "relative",
                      overflow: "hidden",
                      borderRadius: 16,
                      borderWidth: 1.3,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#000000",
                    }}
                  >
                    {media.kind === "video" && Platform.OS === "web" ? (
                      React.createElement("video", {
                        src: media.uri,
                        controls: true,
                        muted: true,
                        playsInline: true,
                        style: {
                          width: "100%",
                          maxHeight: 280,
                          display: "block",
                          backgroundColor: "#000000",
                        },
                      })
                    ) : media.kind === "video" ? (
                      <View
                        style={{
                          height: 140,
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#f5f0e6" }}>
                          Video attached
                        </Text>
                        {media.sizeBytes ? (
                          <Text style={{ fontSize: 11, color: "#9e9890" }}>
                            {(media.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                          </Text>
                        ) : null}
                      </View>
                    ) : (
                      <Image
                        source={{ uri: media.uri }}
                        style={{ width: "100%", height: 240 }}
                        resizeMode={media.kind === "gif" ? "contain" : "cover"}
                      />
                    )}

                    <View
                      style={{
                        position: "absolute",
                        left: 10,
                        top: 10,
                        borderRadius: 6,
                        backgroundColor: "rgba(0,0,0,0.75)",
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "800",
                          color: media.kind === "gif" ? "#c8a34b" : "#fa8231",
                          textTransform: "uppercase",
                        }}
                      >
                        {media.kind === "video"
                          ? "VIDEO"
                          : media.kind === "gif"
                            ? "GIF"
                            : "PHOTO"}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => setMedia(null)}
                      accessibilityLabel="Remove attached media"
                      style={{
                        position: "absolute",
                        right: 10,
                        top: 10,
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: "rgba(0,0,0,0.78)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <X size={15} color="#ffffff" />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => void handlePickMedia()}
                    style={({ pressed }) => [
                      {
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderRadius: 14,
                        borderWidth: 1,
                        borderStyle: "dashed",
                        borderColor: "rgba(250,130,49,0.4)",
                        backgroundColor: "rgba(250,130,49,0.06)",
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text style={{ fontSize: 12, color: "#b8b2a8" }}>
                      Tap <Text style={{ fontWeight: "700", color: "#fa8231" }}>Media</Text> to attach a photo or video (max 10 MB)
                    </Text>
                    <Text style={{ fontSize: 12, color: "#fa8231" }}>✦</Text>
                  </Pressable>
                )}

                {/* Poll Builder */}
                {showPoll ? (
                  <View
                    style={{
                      gap: 8,
                      borderRadius: 16,
                      borderWidth: 1.2,
                      borderStyle: "dashed",
                      borderColor: "#2e2c2a",
                      backgroundColor: "#0a0a0b",
                      padding: 12,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "700", color: "#c8a34b" }}>
                        Poll options (2–4)
                      </Text>
                      <Pressable onPress={() => setShowPoll(false)}>
                        <Text style={{ fontSize: 11.5, fontWeight: "600", color: "#9e9890" }}>
                          Remove
                        </Text>
                      </Pressable>
                    </View>
                    {pollOptions.map((option, index) => (
                      <View
                        key={`poll-opt-${index}`}
                        style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                      >
                        <TextInput
                          value={option}
                          onChangeText={(val) => updatePollOption(index, val)}
                          placeholder={`Option ${index + 1}`}
                          placeholderTextColor="#6e6a64"
                          style={{
                            flex: 1,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#131315",
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            fontSize: 13,
                            color: "#f5f0e6",
                          }}
                        />
                        {pollOptions.length > 2 ? (
                          <Pressable
                            onPress={() => removePollOption(index)}
                            style={{ padding: 6 }}
                          >
                            <X size={16} color="#9e9890" />
                          </Pressable>
                        ) : null}
                      </View>
                    ))}
                    {pollOptions.length < 4 ? (
                      <Pressable
                        onPress={addPollOption}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 5,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: "rgba(250,130,49,0.45)",
                          paddingVertical: 7,
                        }}
                      >
                        <Plus size={14} color="#fa8231" />
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#fa8231" }}>
                          Add option
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                {/* Premium / Pay-to-unlock toggle (preserved for eligible tiers) */}
                {canLockPosts && (content.trim().length > 0 || Boolean(media)) ? (
                  <View
                    style={{
                      gap: 10,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#0a0a0b",
                      padding: 12,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                        <Lock size={15} color="#fa8231" />
                        <Text style={{ fontSize: 13, fontWeight: "600", color: "#f5f0e6" }}>
                          Make this post Premium
                        </Text>
                      </View>
                      <Switch
                        value={isLocked}
                        onValueChange={(v) => {
                          setIsLocked(v);
                          if (!v) {
                            setUnlockPriceText("");
                            setPreviewText("");
                          }
                        }}
                        trackColor={{ false: "#3a3835", true: "#fa8231" }}
                        thumbColor="#ffffff"
                      />
                    </View>

                    {isLocked ? (
                      <View style={{ gap: 8 }}>
                        <TextInput
                          value={unlockPriceText}
                          onChangeText={(t) =>
                            setUnlockPriceText(t.replace(/[^0-9]/g, ""))
                          }
                          placeholder="Unlock price (min 10 credits)"
                          placeholderTextColor="#6e6a64"
                          keyboardType="number-pad"
                          style={{
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#131315",
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            fontSize: 13,
                            color: "#f5f0e6",
                          }}
                        />
                        <TextInput
                          value={previewText}
                          onChangeText={(t) => setPreviewText(t.slice(0, 160))}
                          placeholder="Optional teaser text before unlock..."
                          placeholderTextColor="#6e6a64"
                          style={{
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#131315",
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            fontSize: 13,
                            color: "#f5f0e6",
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* Doodle Loading Overlay during upload & publish */}
                {submitting ? (
                  <View
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: "rgba(0,0,0,0.78)",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 24,
                    }}
                  >
                    <DoodleLoader
                      size={48}
                      label={media && media.kind !== "gif" ? "Optimizing & posting..." : "Publishing..."}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <GifPickerModal
        visible={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(item) => {
          setMedia({ uri: item.url, kind: "gif" });
        }}
      />
    </SafeAreaView>
  );
}
