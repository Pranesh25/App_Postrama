import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  Award,
  Calendar,
  Camera,
  Check,
  ExternalLink,
  Film,
  Globe,
  Lock,
  MapPin,
  PenSquare,
  Settings,
  Share2,
  Trash2,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { AvatarCropModal } from "@/components/profile/AvatarCropModal";
import { Avatar } from "@/components/ui/Avatar";
import { EarlyAdopterBadge, VerifiedTick } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DoodleLoader } from "@/components/ui/DoodleLoader";
import { PostCard } from "@/components/feed/PostCard";
import { supabase } from "@/integrations/supabase/client";
import {
  clearProfileHeroMedia,
  compressSquareAvatarFromUri,
  uploadHeroVideo,
  uploadOptimizedAvatar,
  uploadOptimizedHeroImage,
} from "@/lib/data/mediaUpload";
import {
  fetchPostsByUserId,
  fetchProfileByUsername,
  toggleFollowUser,
} from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";
import { isEarlyAdopter } from "@/lib/utils/postMetrics";
import { PLATFORM_LABELS, type SocialPlatform } from "@/lib/utils/linkValidation";

type ProfileTab = "posts" | "replies" | "likes" | "groups";

interface ProfileViewProps {
  username: string;
  showBack?: boolean;
}

/**
 * Shared profile screen used by both app/(tabs)/profile.tsx and app/profile/[username].tsx.
 */
export function ProfileView({ username, showBack = false }: ProfileViewProps) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const [followLoading, setFollowLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [copiedShare, setCopiedShare] = useState(false);
  const [cropSourceUri, setCropSourceUri] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [bgUploading, setBgUploading] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<{
    kind: "error" | "ok";
    text: string;
  } | null>(null);

  // Fix web browser tab title so /profile never stays stuck on "Postrama — Feed".
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && username) {
      document.title = `@${username} — Postrama`;
    }
  }, [username]);

  const { data: profileRes, isLoading: loadingProfile } = useQuery({
    queryKey: ["profile-detail", username, currentUserId],
    queryFn: () => fetchProfileByUsername(username, currentUserId || null),
    enabled: Boolean(username),
  });

  const profile = profileRes?.data ?? null;
  const isOwn = Boolean(profile && profile.id === currentUserId);

  const { data: postsRes, isLoading: loadingPosts } = useQuery({
    queryKey: ["profile-posts", profile?.id, currentUserId],
    queryFn: () =>
      fetchPostsByUserId(profile!.id, currentUserId || null),
    enabled: Boolean(profile?.id),
  });

  const posts = postsRes?.data ?? [];

  const { data: badges = [] } = useQuery({
    queryKey: ["profile-badges", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("user_badges")
        .select("id, badge_type, awarded_at")
        .eq("user_id", profile.id)
        .order("awarded_at", { ascending: false });
      return data ?? [];
    },
    enabled: Boolean(profile?.id),
  });

  const { data: replies = [], isLoading: loadingReplies } = useQuery({
    queryKey: ["profile-replies", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("comments")
        .select("id, content, created_at, post_id")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40);
      return data ?? [];
    },
    enabled: Boolean(profile?.id) && activeTab === "replies",
  });

  const { data: likedPosts = [], isLoading: loadingLikes } = useQuery({
    queryKey: ["profile-likes", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("likes")
        .select("id, created_at, post_id, posts(id, content, created_at)")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40);
      return data ?? [];
    },
    enabled: Boolean(profile?.id) && activeTab === "likes",
  });

  const { data: joinedGroups = [], isLoading: loadingGroups } = useQuery({
    queryKey: ["profile-groups", profile?.id],
    queryFn: async () => {
      if (!supabase || !profile?.id) return [];
      const { data } = await supabase
        .from("community_members")
        .select("id, community_id, communities(id, name, description, visibility, member_count)")
        .eq("user_id", profile.id)
        .order("joined_at", { ascending: false });
      return data ?? [];
    },
    enabled: Boolean(profile?.id) && activeTab === "groups",
  });

  const handleFollowToggle = async () => {
    if (!profile) return;
    if (!isAuthenticated) {
      router.push({
        pathname: "/auth",
        params: { next: `/profile/${profile.username}` },
      });
      return;
    }
    setFollowLoading(true);
    try {
      await toggleFollowUser(
        profile.id,
        currentUserId,
        Boolean(profile.is_following)
      );
      await queryClient.invalidateQueries({
        queryKey: ["profile-detail", username],
      });
      await queryClient.invalidateQueries({ queryKey: ["following-ids"] });
    } finally {
      setFollowLoading(false);
    }
  };

  const handleShareProfile = async () => {
    if (!profile) return;
    const url = `https://postrama.com/profile/${profile.username}`;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
        return;
      }
      await Share.share({
        message: `Check out @${profile.username} on Postrama: ${url}`,
        url,
      });
    } catch {
      // Non-fatal if clipboard/share is cancelled
    }
  };

  const handlePickAvatar = async () => {
    if (!isOwn || !currentUserId) return;
    setMediaNotice(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/jpeg,image/png,image/webp";
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") {
              setCropSourceUri(reader.result);
            }
          };
          reader.readAsDataURL(file);
        };
        input.click();
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setMediaNotice({ kind: "error", text: "Allow photo access to upload an avatar." });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.78,
      });
      if (!picked.canceled && picked.assets[0]?.uri) {
        setAvatarUploading(true);
        const blob = await compressSquareAvatarFromUri(picked.assets[0].uri);
        await uploadOptimizedAvatar(currentUserId, blob);
        await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
        setMediaNotice({ kind: "ok", text: "Profile photo updated!" });
      }
    } catch (err) {
      setMediaNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not update photo.",
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleConfirmAvatarCrop = async (blob: Blob) => {
    if (!currentUserId) return;
    setAvatarUploading(true);
    setMediaNotice(null);
    try {
      await uploadOptimizedAvatar(currentUserId, blob);
      await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      setCropSourceUri(null);
      setMediaNotice({
        kind: "ok",
        text: `Saved optimized photo (${Math.max(1, Math.round(blob.size / 1024))} KB)!`,
      });
    } catch (err) {
      setMediaNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not upload avatar.",
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handlePickHeroMedia = async () => {
    if (!isOwn || !currentUserId) return;
    setMediaNotice(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "video/mp4,video/webm,image/jpeg,image/png,image/webp";
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return;
          setBgUploading(true);
          try {
            if (file.type.startsWith("video/")) {
              await uploadHeroVideo(currentUserId, file);
              setMediaNotice({
                kind: "ok",
                text: `Looping background saved (${(file.size / 1024).toFixed(0)} KB)!`,
              });
            } else {
              const objectUrl = URL.createObjectURL(file);
              try {
                await uploadOptimizedHeroImage(currentUserId, objectUrl);
                setMediaNotice({ kind: "ok", text: "Optimized background image saved!" });
              } finally {
                URL.revokeObjectURL(objectUrl);
              }
            }
            await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
          } catch (err) {
            setMediaNotice({
              kind: "error",
              text: err instanceof Error ? err.message : "Could not upload background.",
            });
          } finally {
            setBgUploading(false);
          }
        };
        input.click();
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setMediaNotice({ kind: "error", text: "Allow media access to set a background." });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos", "images"],
        videoMaxDuration: 5,
        quality: 0.72,
      });
      if (!picked.canceled && picked.assets[0]) {
        setBgUploading(true);
        const asset = picked.assets[0];
        if (asset.type === "video") {
          const resp = await fetch(asset.uri);
          const blob = await resp.blob();
          const sec = asset.duration ? asset.duration / 1000 : undefined;
          await uploadHeroVideo(currentUserId, blob, sec);
          setMediaNotice({ kind: "ok", text: "Looping background saved!" });
        } else {
          await uploadOptimizedHeroImage(currentUserId, asset.uri);
          setMediaNotice({ kind: "ok", text: "Background image saved!" });
        }
        await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      }
    } catch (err) {
      setMediaNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not update background.",
      });
    } finally {
      setBgUploading(false);
    }
  };

  const handleClearHeroMedia = async () => {
    if (!isOwn || !currentUserId) return;
    setBgUploading(true);
    setMediaNotice(null);
    try {
      await clearProfileHeroMedia(currentUserId);
      await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      setMediaNotice({ kind: "ok", text: "Background reset to doodles." });
    } catch (err) {
      setMediaNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not clear background.",
      });
    } finally {
      setBgUploading(false);
    }
  };

  if (loadingProfile) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: "#000000" }}
      >
        <DoodleLoader size={52} label="Loading profile..." />
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
        {showBack && (
          <View className="flex-row items-center gap-3 border-b border-border dark:border-border-dark px-4 py-3">
            <Pressable onPress={() => router.back()}>
              <ArrowLeft size={20} color="#fa8231" />
            </Pressable>
            <Text className="text-lg font-semibold text-foreground dark:text-foreground-dark">
              Profile
            </Text>
          </View>
        )}
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
            @{username} not found
          </Text>
          <Button variant="outline" onPress={() => router.replace("/")}>
            Back to Feed
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const socialEntries = Object.entries(profile.social_links ?? {}).filter(
    ([, val]) => Boolean(val)
  ) as [SocialPlatform, string][];

  const joinedLabel = (() => {
    try {
      return new Date(profile.created_at).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      });
    } catch {
      return "";
    }
  })();

  const EmptyDoodle = ({
    text,
    cta,
  }: {
    text: string;
    cta?: { label: string; onPress: () => void };
  }) => (
    <View
      style={{
        alignItems: "center",
        paddingHorizontal: 24,
        paddingVertical: 56,
        gap: 10,
        position: "relative",
      }}
    >
      <Svg
        width={240}
        height={96}
        viewBox="0 0 240 96"
        style={{ position: "absolute", top: 20, opacity: 0.24 }}
        pointerEvents="none"
      >
        <Path
          d="M24 34 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
          fill="#c8a34b"
        />
        <Path
          d="M212 22 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z"
          fill="#fa8231"
        />
        <Circle
          cx={194}
          cy={76}
          r={4}
          fill="none"
          stroke="#fa8231"
          strokeWidth={1.3}
        />
        <Path
          d="M18 76 q12 -9 24 0 t24 0"
          fill="none"
          stroke="#e8dec8"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      </Svg>
      <Text style={{ fontSize: 14, fontWeight: "600", color: "#9e9890" }}>
        {text}
      </Text>
      {cta ? (
        <Pressable
          onPress={cta.onPress}
          style={({ pressed }) => [
            {
              marginTop: 6,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 999,
              backgroundColor: "#fa8231",
              paddingHorizontal: 16,
              paddingVertical: 8,
            },
            pressed && { opacity: 0.85 },
          ]}
        >
          <PenSquare size={14} color="#ffffff" />
          <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#ffffff" }}>
            {cta.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      {/* Dashed Zine Header */}
      <View
        className="flex-row items-center justify-between px-4 py-3"
        style={{
          borderBottomWidth: 1,
          borderStyle: "dashed",
          borderBottomColor: "#2e2c2a",
        }}
      >
        <View className="flex-row items-center gap-3">
          {showBack ? (
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
              }}
            >
              <ArrowLeft size={18} color="#fa8231" />
            </Pressable>
          ) : null}
          <View>
            <Text
              style={{ fontSize: 17, fontWeight: "800", color: "#f5f0e6" }}
            >
              {profile.display_name}
            </Text>
            <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </Text>
          </View>
        </View>

        {isOwn ? (
          <Pressable
            onPress={() => router.push("/(tabs)/settings")}
            accessibilityLabel="Settings"
            style={({ pressed }) => [
              {
                width: 40,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
              },
              pressed && { opacity: 0.78 },
            ]}
          >
            <Svg
              viewBox="0 0 42 42"
              width={40}
              height={40}
              style={{ position: "absolute", top: 0, left: 0 }}
            >
              <Circle
                cx={21}
                cy={21}
                r={18}
                fill="#131315"
                stroke="#c8a34b"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
            </Svg>
            <View style={{ zIndex: 1 }}>
              <Settings size={16} color="#fa8231" />
            </View>
          </Pressable>
        ) : null}
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 36, paddingTop: 14 }}>
        {/* Unified Single Zine Hero Card (background + scrim + avatar + bio + stats) */}
        <View
          style={{
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            paddingHorizontal: 16,
            marginBottom: 14,
          }}
        >
          <View style={{ position: "relative" }}>
            {/* Hard-offset gold zine shadow */}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 5,
                left: 5,
                right: -5,
                bottom: -5,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: "rgba(200,163,75,0.38)",
                backgroundColor: "rgba(200,163,75,0.08)",
              }}
            />

            <View
              style={{
                borderRadius: 22,
                borderWidth: 1.4,
                borderColor: "#2e2c2a",
                backgroundColor: "#0d0d0f",
                overflow: "hidden",
                position: "relative",
              }}
            >
              {/* Background Layer: 5s looping video / compressed image / doodled fallback */}
              {profile.hero_video_url && Platform.OS === "web" ? (
                <View pointerEvents="none" style={{ position: "absolute", inset: 0 }}>
                  {React.createElement("video", {
                    src: profile.hero_video_url,
                    autoPlay: true,
                    loop: true,
                    muted: true,
                    playsInline: true,
                    style: {
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    },
                  })}
                </View>
              ) : profile.hero_image_url ? (
                <Image
                  source={{ uri: profile.hero_image_url }}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    width: "100%",
                    height: "100%",
                  }}
                  resizeMode="cover"
                />
              ) : (
                <Svg
                  viewBox="0 0 600 280"
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                  preserveAspectRatio="xMidYMid slice"
                  pointerEvents="none"
                >
                  <Path
                    d="M48 42 l3.5 7 7 3.5 -7 3.5 -3.5 7 -3.5 -7 -7 -3.5 7 -3.5z"
                    fill="#c8a34b"
                    opacity={0.4}
                  />
                  <Path
                    d="M542 46 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
                    fill="#fa8231"
                    opacity={0.45}
                  />
                  <Path
                    d="M110 218 q24 -26 48 0 t48 0"
                    fill="none"
                    stroke="#c8a34b"
                    strokeWidth={1.4}
                    strokeDasharray="4 4"
                    opacity={0.25}
                  />
                  <Path
                    d="M360 32 q36 42 84 -6"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    opacity={0.26}
                  />
                  <Circle
                    cx={500}
                    cy={220}
                    r={10}
                    fill="none"
                    stroke="#e8dec8"
                    strokeWidth={1.3}
                    opacity={0.2}
                  />
                </Svg>
              )}

              {/* Dark readability gradient scrim over media */}
              <Svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                pointerEvents="none"
              >
                <Defs>
                  <LinearGradient id="heroScrim" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#000000" stopOpacity="0.45" />
                    <Stop offset="0.5" stopColor="#000000" stopOpacity="0.68" />
                    <Stop offset="1" stopColor="#000000" stopOpacity="0.90" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#heroScrim)" />
              </Svg>

              {/* Uploading doodle overlay */}
              {bgUploading ? (
                <View
                  style={{
                    position: "absolute",
                    inset: 0,
                    backgroundColor: "rgba(0,0,0,0.72)",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 10,
                  }}
                >
                  <DoodleLoader size={48} label="Optimizing background..." />
                </View>
              ) : null}

              {/* Foreground Unified Content */}
              <View style={{ padding: 18, gap: 10, zIndex: 2 }}>
                {/* Top row: Scribble-ring Avatar w/ Camera button + Action pills */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <View
                    style={{
                      width: 88,
                      height: 88,
                      position: "relative",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Svg
                      viewBox="0 0 88 88"
                      width={88}
                      height={88}
                      style={{ position: "absolute", top: 0, left: 0 }}
                      pointerEvents="none"
                    >
                      <Path
                        d="M44 4 C68 3 85 20 83 45 C81 69 63 85 40 83 C18 81 4 62 6 39 C8 16 24 5 49 6"
                        fill="rgba(0,0,0,0.65)"
                        stroke="#fa8231"
                        strokeWidth={2.4}
                        strokeLinecap="round"
                      />
                      <Path
                        d="M36 6 C62 4 82 22 79 47 C76 70 57 83 34 80"
                        fill="none"
                        stroke="#c8a34b"
                        strokeWidth={1.4}
                        strokeDasharray="6 4"
                        strokeLinecap="round"
                        opacity={0.85}
                      />
                    </Svg>
                    <View
                      style={{
                        width: 70,
                        height: 70,
                        borderRadius: 35,
                        overflow: "hidden",
                        backgroundColor: "#131315",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Avatar
                        size="lg"
                        sizePx={70}
                        src={profile.avatar_url}
                        fallback={profile.display_name}
                      />
                    </View>

                    {isOwn ? (
                      <Pressable
                        onPress={() => void handlePickAvatar()}
                        accessibilityRole="button"
                        accessibilityLabel="Upload profile photo"
                        style={({ pressed }) => [
                          {
                            position: "absolute",
                            right: -2,
                            bottom: -2,
                            width: 30,
                            height: 30,
                            borderRadius: 15,
                            backgroundColor: "#fa8231",
                            borderWidth: 2,
                            borderColor: "#000000",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 5,
                          },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <Camera size={14} color="#ffffff" strokeWidth={2.3} />
                      </Pressable>
                    ) : null}
                  </View>

                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: 7,
                    }}
                  >
                    {isOwn ? (
                      <>
                        <Pressable
                          onPress={() => void handlePickHeroMedia()}
                          accessibilityLabel="Upload 5s video or image background"
                          style={({ pressed }) => [
                            {
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 5,
                              borderRadius: 999,
                              borderWidth: 1.2,
                              borderColor: "rgba(250,130,49,0.55)",
                              backgroundColor: "rgba(19,19,21,0.85)",
                              paddingHorizontal: 11,
                              paddingVertical: 7,
                            },
                            pressed && { opacity: 0.8 },
                          ]}
                        >
                          <Film size={13} color="#fa8231" />
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: "700",
                              color: "#f5f0e6",
                            }}
                          >
                            {profile.hero_video_url || profile.hero_image_url
                              ? "Change BG"
                              : "BG (5s)"}
                          </Text>
                        </Pressable>

                        {profile.hero_video_url || profile.hero_image_url ? (
                          <Pressable
                            onPress={() => void handleClearHeroMedia()}
                            accessibilityLabel="Remove background"
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 15,
                              borderWidth: 1,
                              borderColor: "#3a3532",
                              backgroundColor: "rgba(19,19,21,0.85)",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Trash2 size={13} color="#fca5a5" />
                          </Pressable>
                        ) : null}
                      </>
                    ) : null}

                    <Pressable
                      onPress={handleShareProfile}
                      accessibilityLabel="Share profile"
                      style={({ pressed }) => [
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          borderRadius: 999,
                          borderWidth: 1.2,
                          borderColor: copiedShare ? "#10b981" : "#2e2c2a",
                          backgroundColor: "rgba(19,19,21,0.85)",
                          paddingHorizontal: 11,
                          paddingVertical: 7,
                        },
                        pressed && { opacity: 0.78 },
                      ]}
                    >
                      {copiedShare ? (
                        <Check size={13} color="#10b981" />
                      ) : (
                        <Share2 size={13} color="#c8a34b" />
                      )}
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: "700",
                          color: copiedShare ? "#10b981" : "#e8dec8",
                        }}
                      >
                        {copiedShare ? "Copied!" : "Share"}
                      </Text>
                    </Pressable>

                    {isOwn ? (
                      <Pressable
                        onPress={() => router.push("/(tabs)/settings")}
                        style={({ pressed }) => [
                          {
                            borderRadius: 999,
                            borderWidth: 1.2,
                            borderColor: "#c8a34b",
                            backgroundColor: "rgba(19,19,21,0.9)",
                            paddingHorizontal: 13,
                            paddingVertical: 7,
                          },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: "700",
                            color: "#f5f0e6",
                          }}
                        >
                          Edit Profile
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={handleFollowToggle}
                        disabled={followLoading}
                        style={({ pressed }) => [
                          {
                            borderRadius: 999,
                            borderWidth: 1.2,
                            borderColor: profile.is_following
                              ? "#2e2c2a"
                              : "#fa8231",
                            backgroundColor: profile.is_following
                              ? "rgba(19,19,21,0.9)"
                              : "#fa8231",
                            paddingHorizontal: 15,
                            paddingVertical: 7,
                          },
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: "700",
                            color: "#ffffff",
                          }}
                        >
                          {followLoading
                            ? "..."
                            : profile.is_following
                              ? "Following"
                              : "Follow"}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>

                {/* Inline upload/validation notice */}
                {mediaNotice ? (
                  <View
                    style={{
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor:
                        mediaNotice.kind === "error"
                          ? "rgba(239,68,68,0.5)"
                          : "rgba(16,185,129,0.5)",
                      backgroundColor:
                        mediaNotice.kind === "error"
                          ? "rgba(239,68,68,0.16)"
                          : "rgba(16,185,129,0.16)",
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color:
                          mediaNotice.kind === "error" ? "#fca5a5" : "#6ee7b7",
                      }}
                    >
                      {mediaNotice.text}
                    </Text>
                  </View>
                ) : null}

                {/* Name + Handle + Bio */}
                <View style={{ gap: 2, marginTop: 2 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 22,
                        fontWeight: "800",
                        color: "#ffffff",
                      }}
                    >
                      {profile.display_name}
                    </Text>
                    {profile.is_verified ? <VerifiedTick size={16} /> : null}
                    {isEarlyAdopter(profile.created_at) ? (
                      <EarlyAdopterBadge />
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 13, color: "#c8c2b8" }}>
                    @{profile.username}
                  </Text>
                </View>

                {profile.bio ? (
                  <Text
                    style={{
                      fontSize: 13.5,
                      lineHeight: 20,
                      color: "#f5f0e6",
                    }}
                  >
                    {profile.bio}
                  </Text>
                ) : null}

                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 14,
                  }}
                >
                  {profile.location ? (
                    <View
                      style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                    >
                      <MapPin size={13} color="#c8a34b" />
                      <Text style={{ fontSize: 12, color: "#d4cec4" }}>
                        {profile.location}
                      </Text>
                    </View>
                  ) : null}
                  {joinedLabel ? (
                    <View
                      style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                    >
                      <Calendar size={13} color="#c8a34b" />
                      <Text style={{ fontSize: 12, color: "#d4cec4" }}>
                        Joined {joinedLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {socialEntries.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {socialEntries.map(([platform, url]) => (
                      <Pressable
                        key={platform}
                        onPress={() => {
                          Linking.openURL(url).catch(() => {});
                        }}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: "rgba(250,130,49,0.4)",
                          backgroundColor: "rgba(0,0,0,0.55)",
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                        }}
                      >
                        <ExternalLink size={11} color="#fa8231" />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "600",
                            color: "#fa8231",
                          }}
                        >
                          {PLATFORM_LABELS[platform] ?? platform}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 18,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderStyle: "dashed",
                    borderTopColor: "rgba(232,222,200,0.22)",
                  }}
                >
                  <Text style={{ fontSize: 12.5, color: "#d4cec4" }}>
                    <Text style={{ fontWeight: "800", color: "#ffffff" }}>
                      {profile.following_count ?? 0}
                    </Text>{" "}
                    Following
                  </Text>
                  <Text style={{ fontSize: 12.5, color: "#d4cec4" }}>
                    <Text style={{ fontWeight: "800", color: "#ffffff" }}>
                      {profile.followers_count ?? 0}
                    </Text>{" "}
                    Followers
                  </Text>
                </View>

                {badges.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {badges.map((b) => (
                      <View
                        key={b.id}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: "#c8a34b",
                          backgroundColor: "rgba(0,0,0,0.6)",
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                        }}
                      >
                        <Award size={12} color="#c8a34b" />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "600",
                            color: "#f5f0e6",
                            textTransform: "capitalize",
                          }}
                        >
                          {b.badge_type.replace(/[_-]+/g, " ")}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        </View>

        {/* Profile Tabs with wavy hand-drawn orange underline */}
        <View
          style={{
            flexDirection: "row",
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            borderBottomWidth: 1,
            borderStyle: "dashed",
            borderBottomColor: "#262523",
            paddingHorizontal: 8,
            paddingTop: 4,
          }}
        >
          {(
            [
              { id: "posts", label: "Posts" },
              { id: "replies", label: "Replies" },
              { id: "likes", label: "Likes" },
              { id: "groups", label: "Groups" },
            ] as { id: ProfileTab; label: string }[]
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 10,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    color: active ? "#fa8231" : "#9e9890",
                    fontWeight: active ? "700" : "600",
                  }}
                >
                  {t.label}
                </Text>
                <Svg
                  width={46}
                  height={6}
                  viewBox="0 0 46 6"
                  style={{ marginTop: 4, opacity: active ? 1 : 0 }}
                >
                  <Path
                    d="M1 3 Q6 0 11 3 T23 3 T35 3 T45 3"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </Pressable>
            );
          })}
        </View>

        {/* Tab Content */}
        <View style={{ width: "100%", maxWidth: 620, alignSelf: "center" }}>
          {activeTab === "posts" ? (
            loadingPosts ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
            ) : posts.length === 0 ? (
              <EmptyDoodle
                text="No public posts yet."
                cta={
                  isOwn
                    ? {
                        label: "Write your first post",
                        onPress: () => router.push("/compose"),
                      }
                    : undefined
                }
              />
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                  onCardPress={() =>
                    router.push({
                      pathname: "/post/[postId]",
                      params: { postId: post.id },
                    })
                  }
                  onTagOrMentionPress={(label) => {
                    if (label.startsWith("#")) {
                      router.push({
                        pathname: "/hashtag/[tag]",
                        params: { tag: label.slice(1) },
                      });
                    } else if (label.startsWith("@")) {
                      router.push({
                        pathname: "/profile/[username]",
                        params: { username: label.slice(1) },
                      });
                    }
                  }}
                />
              ))
            )
          ) : activeTab === "replies" ? (
            loadingReplies ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
            ) : replies.length === 0 ? (
              <EmptyDoodle text="No replies yet." />
            ) : (
              <View style={{ padding: 16, gap: 10 }}>
                {replies.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() =>
                      router.push({
                        pathname: "/post/[postId]",
                        params: { postId: r.post_id },
                      })
                    }
                    style={{
                      borderRadius: 16,
                      borderWidth: 1.3,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      padding: 14,
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 13.5, color: "#f5f0e6" }}>
                      {r.content}
                    </Text>
                    <Text style={{ fontSize: 11, color: "#9e9890" }}>
                      {new Date(r.created_at).toLocaleDateString()} · View thread →
                    </Text>
                  </Pressable>
                ))}
              </View>
            )
          ) : activeTab === "likes" ? (
            loadingLikes ? (
              <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
            ) : likedPosts.length === 0 ? (
              <EmptyDoodle text="No liked posts yet." />
            ) : (
              <View style={{ padding: 16, gap: 10 }}>
                {likedPosts.map((row) => {
                  const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
                  if (!post) return null;
                  return (
                    <Pressable
                      key={row.id}
                      onPress={() =>
                        router.push({
                          pathname: "/post/[postId]",
                          params: { postId: post.id },
                        })
                      }
                      style={{
                        borderRadius: 16,
                        borderWidth: 1.3,
                        borderColor: "#2e2c2a",
                        backgroundColor: "#131315",
                        padding: 14,
                        gap: 4,
                      }}
                    >
                      <Text
                        style={{ fontSize: 13.5, color: "#f5f0e6" }}
                        numberOfLines={3}
                      >
                        {post.content}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#9e9890" }}>
                        {new Date(post.created_at).toLocaleDateString()} · Open post →
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )
          ) : loadingGroups ? (
            <ActivityIndicator color="#fa8231" style={{ paddingVertical: 40 }} />
          ) : joinedGroups.length === 0 ? (
            <EmptyDoodle text="Not in any communities yet." />
          ) : (
            <View style={{ padding: 16, gap: 10 }}>
              {joinedGroups.map((row) => {
                const comm = Array.isArray(row.communities)
                  ? row.communities[0]
                  : row.communities;
                if (!comm) return null;
                const isPrivate = comm.visibility === "private";
                return (
                  <Pressable
                    key={row.id}
                    onPress={() =>
                      router.push({
                        pathname: "/community/[communityId]",
                        params: { communityId: comm.id },
                      })
                    }
                    style={{
                      borderRadius: 16,
                      borderWidth: 1.3,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      padding: 14,
                      gap: 4,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      {isPrivate ? (
                        <Lock size={13} color="#c8a34b" />
                      ) : (
                        <Globe size={13} color="#fa8231" />
                      )}
                      <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#f5f0e6" }}>
                        {comm.name}
                      </Text>
                    </View>
                    {comm.description ? (
                      <Text
                        style={{ fontSize: 12, color: "#9e9890" }}
                        numberOfLines={2}
                      >
                        {comm.description}
                      </Text>
                    ) : null}
                    <Text style={{ fontSize: 11, color: "#9e9890" }}>
                      {comm.member_count} members
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <AvatarCropModal
        visible={Boolean(cropSourceUri)}
        imageUri={cropSourceUri}
        uploading={avatarUploading}
        onCancel={() => setCropSourceUri(null)}
        onConfirm={(blob) => void handleConfirmAvatarCrop(blob)}
      />
    </SafeAreaView>
  );
}
