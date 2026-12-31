import React, { useState } from "react";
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
import { GifPickerModal } from "@/components/media/GifPickerModal";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { CharacterCounter } from "@/components/ui/CharacterCounter";
import { createPost } from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { getTierLimits } from "@/lib/utils/tierLimits";

const QUICK_EMOJIS = ["🚀", "🔥", "💡", "🎯", "✨", "👏", "🙌", "❤️"];

/**
 * Phase 1 + 2 — 1-to-1 refactor of
 * twttr-clone-central/src/components/feed/CreatePost.tsx.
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
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [isGif, setIsGif] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPriceText, setUnlockPriceText] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isOverLimit = maxTextLength !== Infinity && content.length > maxTextLength;
  const unlockPrice = unlockPriceText ? parseInt(unlockPriceText, 10) : null;
  const canSubmit =
    (content.trim().length > 0 || Boolean(imageUri)) &&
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

  const handlePickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Allow photo library access to attach an image."
      );
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: tierLimits.imageQuality,
      allowsEditing: false,
    });
    if (!picked.canceled && picked.assets[0]?.uri) {
      setImageUri(picked.assets[0].uri);
      setIsGif(false);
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
      Alert.alert(
        "Posting restricted",
        `You are banned from posting until ${postingBannedUntil!.toLocaleString()}`
      );
      return;
    }
    if (!content.trim() && !imageUri) return;

    if (showPoll && pollOptions.filter((o) => o.trim()).length < 2) {
      Alert.alert("Poll incomplete", "Please add at least 2 poll options.");
      return;
    }
    if (isOverLimit) {
      Alert.alert(
        "Limit exceeded",
        `Content exceeds your ${maxTextLength.toLocaleString()} character limit.`
      );
      return;
    }
    if (isLocked && canLockPosts && (!unlockPrice || unlockPrice < 10)) {
      Alert.alert(
        "Invalid unlock price",
        "Premium posts require a minimum unlock price of 10 credits."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await createPost({
        userId,
        title: title.trim() || null,
        content: content.trim(),
        isPoll: showPoll,
        pollOptions: showPoll ? pollOptions : [],
        mediaUrls: imageUri ? [imageUri] : null,
        mediaType: imageUri ? "image" : null,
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
      Alert.alert(
        "Error posting",
        err instanceof Error ? err.message : "Could not create post"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <Pressable
          onPress={handleClose}
          className="h-9 w-9 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
          accessibilityLabel="Close composer"
        >
          <X size={20} color="#64748b" />
        </Pressable>

        <Text className="text-base font-semibold text-foreground dark:text-foreground-dark">
          New Post
        </Text>

        <Button
          size="sm"
          onPress={handlePost}
          loading={submitting}
          disabled={!canSubmit}
          className="px-5"
        >
          Post
        </Button>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="p-4 gap-4"
          keyboardShouldPersistTaps="handled"
        >
          {isPostingBanned && (
            <View className="flex-row items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3">
              <AlertCircle size={16} color="#ef4444" />
              <Text className="flex-1 text-xs text-destructive">
                You are temporarily banned from posting until{" "}
                {postingBannedUntil!.toLocaleString()}.
              </Text>
            </View>
          )}

          {/* Author + Main TextInput */}
          <View className="flex-row items-start gap-3">
            <Avatar
              src={currentUser?.profile?.avatar_url}
              fallback={
                currentUser?.profile?.display_name ||
                currentUser?.profile?.username ||
                "P"
              }
            />
            <View className="flex-1 gap-2">
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Optional title..."
                placeholderTextColor="#94a3b8"
                className="text-base font-semibold text-foreground dark:text-foreground-dark"
              />
              <TextInput
                value={content}
                onChangeText={setContent}
                placeholder="What's happening? Use @ to mention or # for hashtags"
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                autoFocus
                className={`min-h-[140px] text-[15px] leading-[22px] ${
                  isOverLimit
                    ? "text-destructive"
                    : "text-foreground dark:text-foreground-dark"
                }`}
              />
            </View>
          </View>

          <View className="flex-row items-center justify-between">
            <CharacterCounter current={content.length} max={maxTextLength} />
            <Text className="text-[11px] uppercase tracking-wider text-muted-foreground dark:text-muted-foreground-dark">
              Tier: {tier}
            </Text>
          </View>

          {/* Image / GIF Preview */}
          {imageUri ? (
            <View className="relative overflow-hidden rounded-2xl border border-border dark:border-border-dark bg-black">
              <Image
                source={{ uri: imageUri }}
                style={{ width: "100%", height: 224 }}
                resizeMode={isGif ? "contain" : "cover"}
              />
              {isGif ? (
                <View className="absolute left-2 top-2 rounded-md bg-black/75 px-2 py-0.5">
                  <Text className="text-[10px] font-bold text-white">GIF</Text>
                </View>
              ) : null}
              <Pressable
                onPress={() => {
                  setImageUri(null);
                  setIsGif(false);
                }}
                className="absolute right-2 top-2 h-8 w-8 items-center justify-center rounded-full bg-black/70"
              >
                <X size={16} color="#ffffff" />
              </Pressable>
            </View>
          ) : null}

          {/* Poll Builder */}
          {showPoll ? (
            <View className="gap-2 rounded-2xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-3">
              <Text className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground-dark">
                Poll Options (2–4)
              </Text>
              {pollOptions.map((option, index) => (
                <View key={`poll-opt-${index}`} className="flex-row items-center gap-2">
                  <TextInput
                    value={option}
                    onChangeText={(val) => updatePollOption(index, val)}
                    placeholder={`Option ${index + 1}`}
                    placeholderTextColor="#94a3b8"
                    className="flex-1 rounded-xl border border-border dark:border-border-dark bg-background dark:bg-background-dark px-3 py-2 text-sm text-foreground dark:text-foreground-dark"
                  />
                  {pollOptions.length > 2 && (
                    <Pressable
                      onPress={() => removePollOption(index)}
                      className="h-8 w-8 items-center justify-center rounded-full active:bg-muted dark:active:bg-muted-dark"
                    >
                      <X size={16} color="#64748b" />
                    </Pressable>
                  )}
                </View>
              ))}
              {pollOptions.length < 4 && (
                <Button variant="outline" size="sm" onPress={addPollOption}>
                  <Plus size={14} color="#fa8231" />
                  <Text className="text-xs font-medium text-primary">
                    Add option
                  </Text>
                </Button>
              )}
            </View>
          ) : null}

          {/* Premium / Pay-to-unlock toggle */}
          {canLockPosts && (content.trim().length > 0 || Boolean(imageUri)) ? (
            <View className="gap-3 rounded-2xl border border-border dark:border-border-dark bg-secondary/40 dark:bg-secondary-dark p-3.5">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Lock size={16} color="#fa8231" />
                  <Text className="text-sm font-medium text-foreground dark:text-foreground-dark">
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
                  trackColor={{ false: "#64748b", true: "#fa8231" }}
                  thumbColor="#ffffff"
                />
              </View>

              {isLocked && (
                <View className="gap-2">
                  <View>
                    <Text className="mb-1 text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      Unlock price (credits) — minimum 10
                    </Text>
                    <TextInput
                      value={unlockPriceText}
                      onChangeText={(t) =>
                        setUnlockPriceText(t.replace(/[^0-9]/g, ""))
                      }
                      placeholder="e.g. 50"
                      placeholderTextColor="#94a3b8"
                      keyboardType="number-pad"
                      className="rounded-xl border border-border dark:border-border-dark bg-background dark:bg-background-dark px-3 py-2 text-sm text-foreground dark:text-foreground-dark"
                    />
                  </View>
                  <View>
                    <Text className="mb-1 text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      Preview text (shown before unlock — optional)
                    </Text>
                    <TextInput
                      value={previewText}
                      onChangeText={(t) => setPreviewText(t.slice(0, 160))}
                      placeholder="A tempting one-line teaser..."
                      placeholderTextColor="#94a3b8"
                      className="rounded-xl border border-border dark:border-border-dark bg-background dark:bg-background-dark px-3 py-2 text-sm text-foreground dark:text-foreground-dark"
                    />
                  </View>
                </View>
              )}
            </View>
          ) : null}

          {/* Quick Emoji Strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="flex-row gap-2 py-1"
          >
            {QUICK_EMOJIS.map((emoji) => (
              <Pressable
                key={emoji}
                onPress={() => setContent((prev) => prev + emoji)}
                className="h-9 w-9 items-center justify-center rounded-full border border-border dark:border-border-dark bg-card dark:bg-card-dark active:opacity-70"
              >
                <Text className="text-base">{emoji}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </ScrollView>

        {/* Bottom Toolbar */}
        <View className="flex-row items-center gap-2 border-t border-border dark:border-border-dark px-4 py-2.5">
          <Pressable
            onPress={handlePickImage}
            className="flex-row items-center gap-1.5 rounded-xl px-3 py-2 active:bg-muted dark:active:bg-muted-dark"
          >
            <ImageIcon size={20} color="#fa8231" />
            <Text className="text-xs font-medium text-foreground dark:text-foreground-dark">
              Image
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setGifOpen(true)}
            className="flex-row items-center gap-1.5 rounded-xl px-3 py-2 active:bg-muted dark:active:bg-muted-dark"
            accessibilityLabel="Add GIF or sticker"
          >
            <Sparkles size={20} color={isGif ? "#fa8231" : "#64748b"} />
            <Text
              className={`text-xs font-medium ${
                isGif
                  ? "text-primary"
                  : "text-foreground dark:text-foreground-dark"
              }`}
            >
              GIF
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setShowPoll((v) => !v)}
            className="flex-row items-center gap-1.5 rounded-xl px-3 py-2 active:bg-muted dark:active:bg-muted-dark"
          >
            <ListOrdered size={20} color={showPoll ? "#fa8231" : "#64748b"} />
            <Text
              className={`text-xs font-medium ${
                showPoll
                  ? "text-primary"
                  : "text-foreground dark:text-foreground-dark"
              }`}
            >
              Poll
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <GifPickerModal
        visible={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(item) => {
          setImageUri(item.url);
          setIsGif(true);
        }}
      />
    </SafeAreaView>
  );
}
