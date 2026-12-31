import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  useWindowDimensions,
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
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { AvatarCropModal } from "@/components/profile/AvatarCropModal";
import { VideoTrimModal } from "@/components/profile/VideoTrimModal";
import { Avatar } from "@/components/ui/Avatar";
import { EarlyAdopterBadge, VerifiedTick } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DoodleLoader } from "@/components/ui/DoodleLoader";
import { PostCard } from "@/components/feed/PostCard";
import { supabase } from "@/integrations/supabase/client";
import {
  clearProfileHeroMedia,
  compressSquareAvatarFromUri,
  MAX_AVATAR_BUCKET_BYTES,
  MAX_HERO_VIDEO_SECONDS,
  MAX_TRIMMABLE_VIDEO_SECONDS,
  readVideoDurationWeb,
  removeProfileAvatar,
  uploadHeroVideo,
  uploadOptimizedAvatar,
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
  const { height: windowHeight } = useWindowDimensions();
  const heroHeight = Math.max(520, windowHeight - 104);
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const [followLoading, setFollowLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [copiedShare, setCopiedShare] = useState(false);
  const [cropSourceUri, setCropSourceUri] = useState<string | null>(null);
  const [trimTarget, setTrimTarget] = useState<{
    file: Blob;
    durationSec: number;
  } | null>(null);
  const [trimUploadError, setTrimUploadError] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [bgUploading, setBgUploading] = useState(false);
  const [mediaMenuOpen, setMediaMenuOpen] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<{
    kind: "error" | "ok";
    text: string;
  } | null>(null);

  // Auto-dismiss upload errors & confirmations so they never stay stuck until refresh.
  useEffect(() => {
    if (!mediaNotice) return;
    const timer = setTimeout(() => setMediaNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [mediaNotice]);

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
        text: "Profile photo updated.",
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

  const handleRemoveAvatar = async () => {
    if (!isOwn || !currentUserId) return;
    setAvatarUploading(true);
    setMediaNotice(null);
    try {
      await removeProfileAvatar(currentUserId);
      await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      setMediaNotice({ kind: "ok", text: "Profile photo removed." });
    } catch (err) {
      setMediaNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not remove photo.",
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handlePickBackgroundVideo = async () => {
    if (!isOwn || !currentUserId) return;
    setMediaNotice(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "video/mp4,video/webm,video/quicktime,video/*";
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return;
          setMediaNotice(null);
          try {
            const dur = await readVideoDurationWeb(file);
            if (dur > MAX_TRIMMABLE_VIDEO_SECONDS) {
              setMediaNotice({
                kind: "error",
                text: `That video is ${dur.toFixed(1)}s long. Max allowed is 1 minute (60s).`,
              });
              return;
            }
            // Videos > 5s (up to 60s) OR > 3 MB open the 5-second trimmer & compressor.
            if (dur > MAX_HERO_VIDEO_SECONDS || file.size > MAX_AVATAR_BUCKET_BYTES) {
              setTrimUploadError(null);
              setTrimTarget({ file, durationSec: dur });
              return;
            }
            setBgUploading(true);
            await uploadHeroVideo(currentUserId, file, dur);
            await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
            setMediaNotice({
              kind: "ok",
              text: "Background video updated.",
            });
          } catch (err) {
            setMediaNotice({
              kind: "error",
              text: err instanceof Error ? err.message : "Could not upload video.",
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
        setMediaNotice({ kind: "error", text: "Allow media access to upload a video." });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsEditing: true,
        videoMaxDuration: 5,
        quality: 0.72,
      });
      if (!picked.canceled && picked.assets[0]) {
        setBgUploading(true);
        const asset = picked.assets[0];
        const sec = asset.duration ? asset.duration / 1000 : undefined;
        if (typeof sec === "number" && sec > MAX_TRIMMABLE_VIDEO_SECONDS) {
          setMediaNotice({
            kind: "error",
            text: `That video is ${sec.toFixed(1)}s long. Max allowed is 1 minute (60s).`,
          });
          return;
        }
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        await uploadHeroVideo(currentUserId, blob, sec);
        await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
        setMediaNotice({ kind: "ok", text: "Background video updated!" });
      }
    } catch (err) {
      setMediaNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not update background video.",
      });
    } finally {
      setBgUploading(false);
    }
  };

  const handleConfirmTrimmedVideo = async (
    trimmedBlob: Blob,
    trimmedDurationSec: number
  ) => {
    if (!currentUserId) return;
    setBgUploading(true);
    setTrimUploadError(null);
    setMediaNotice(null);
    try {
      await uploadHeroVideo(currentUserId, trimmedBlob, trimmedDurationSec);
      await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      setTrimTarget(null);
      setMediaNotice({
        kind: "ok",
        text: "Background video updated.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not upload trimmed video.";
      setTrimUploadError(msg);
      setMediaNotice({ kind: "error", text: msg });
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
      setMediaNotice({ kind: "ok", text: "Background video removed." });
    } catch (err) {
      setMediaNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not remove background video.",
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
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 36 }}>
        {/* Full-screen Hero Background (stretches full viewport above tab bar) */}
        <View
          style={{
            width: "100%",
            height: heroHeight,
            backgroundColor: "#0d0d0f",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {/* Background Layer: 5s looping video (or doodled canvas fallback — image stays in circle avatar!) */}
          {profile.hero_video_url && Platform.OS === "web" ? (
            <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
              {React.createElement("video", {
                key: profile.hero_video_url,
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
          ) : (
            <Svg
              viewBox="0 0 600 360"
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }}
              preserveAspectRatio="xMidYMid slice"
              pointerEvents="none"
            >
              <Path
                d="M72 86 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4z"
                fill="#c8a34b"
                opacity={0.45}
              />
              <Path
                d="M520 96 l3.5 7 7 3.5 -7 3.5 -3.5 7 -3.5 -7 -7 -3.5 7 -3.5z"
                fill="#fa8231"
                opacity={0.45}
              />
              <Path
                d="M150 220 q28 -32 56 0 t56 0"
                fill="none"
                stroke="#c8a34b"
                strokeWidth={1.6}
                strokeDasharray="5 5"
                opacity={0.3}
              />
              <Path
                d="M360 175 q42 46 96 -8"
                fill="none"
                stroke="#fa8231"
                strokeWidth={1.8}
                strokeLinecap="round"
                opacity={0.28}
              />
              <Circle
                cx={300}
                cy={150}
                r={52}
                fill="rgba(250,130,49,0.08)"
                stroke="rgba(250,130,49,0.28)"
                strokeWidth={1.6}
                strokeDasharray="6 6"
              />
              <Circle
                cx={468}
                cy={260}
                r={7}
                fill="none"
                stroke="#e8dec8"
                strokeWidth={1.4}
                opacity={0.26}
              />
            </Svg>
          )}

          {/* Top + Bottom smooth dark gradient scrim fading into pure #000000 */}
          <Svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }}
            pointerEvents="none"
          >
            <Defs>
              <LinearGradient id="heroScrimClean" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000000" stopOpacity="0.52" />
                <Stop offset="0.28" stopColor="#000000" stopOpacity="0.06" />
                <Stop offset="0.62" stopColor="#000000" stopOpacity="0.28" />
                <Stop offset="1" stopColor="#000000" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#heroScrimClean)" />
          </Svg>

          {/* Clean Top Overlay: Back on left, Share on right */}
          <View
            style={{
              position: "absolute",
              top: 14,
              left: 14,
              right: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 5,
            }}
          >
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              accessibilityLabel="Back"
              style={({ pressed }) => [
                {
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: "rgba(0,0,0,0.45)",
                  alignItems: "center",
                  justifyContent: "center",
                },
                pressed && { opacity: 0.75 },
              ]}
            >
              <ArrowLeft size={20} color="#ffffff" strokeWidth={2.2} />
            </Pressable>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Pressable
                onPress={handleShareProfile}
                accessibilityLabel="Share profile"
                style={({ pressed }) => [
                  {
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: "rgba(0,0,0,0.48)",
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  pressed && { opacity: 0.75 },
                ]}
              >
                {copiedShare ? (
                  <Check size={19} color="#10b981" strokeWidth={2.4} />
                ) : (
                  <Share2 size={19} color="#ffffff" strokeWidth={2.1} />
                )}
              </Pressable>

              {isOwn ? (
                <Pressable
                  onPress={() => router.push("/(tabs)/settings")}
                  accessibilityLabel="Profile settings"
                  style={({ pressed }) => [
                    {
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: "rgba(0,0,0,0.56)",
                      alignItems: "center",
                      justifyContent: "center",
                      position: "relative",
                    },
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <Svg
                    viewBox="0 0 40 40"
                    width={40}
                    height={40}
                    style={{ position: "absolute", top: 0, left: 0 }}
                    pointerEvents="none"
                  >
                    <Circle
                      cx={20}
                      cy={20}
                      r={18}
                      fill="none"
                      stroke="#fa8231"
                      strokeWidth={1.7}
                      strokeDasharray="5 3"
                    />
                  </Svg>
                  <View style={{ zIndex: 1 }}>
                    <Settings size={18} color="#f5f0e6" strokeWidth={2.1} />
                  </View>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Uploading doodle overlay */}
          {bgUploading || avatarUploading ? (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0,0,0,0.72)",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 10,
              }}
            >
              <DoodleLoader size={48} label="Uploading..." />
            </View>
          ) : null}

          {/* Bottom Edge of Hero: Circle Scribble-Ring Avatar (w/ Camera icon) + Display Name */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              paddingHorizontal: 20,
              paddingBottom: 14,
              zIndex: 4,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 620,
                alignSelf: "center",
                gap: 10,
              }}
            >
              {/* Kept Circle Profile Photo with Scribble Ring & Camera Icon */}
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
                    width: 72,
                    height: 72,
                    borderRadius: 36,
                    overflow: "hidden",
                    backgroundColor: "#131315",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Avatar
                    size="lg"
                    sizePx={72}
                    src={profile.avatar_url}
                    fallback={profile.display_name}
                  />
                </View>

                {isOwn ? (
                  <Pressable
                    onPress={() => {
                      setMediaNotice(null);
                      setMediaMenuOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Profile photo and background video options"
                    style={({ pressed }) => [
                      {
                        position: "absolute",
                        left: "50%",
                        marginLeft: -14,
                        bottom: -4,
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: "#fa8231",
                        borderWidth: 2,
                        borderColor: "#000000",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 6,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Camera size={14} color="#ffffff" strokeWidth={2.3} />
                  </Pressable>
                ) : null}
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <Text
                  style={{
                    fontSize: 30,
                    fontWeight: "900",
                    color: "#ffffff",
                    letterSpacing: -0.5,
                  }}
                >
                  {profile.display_name}
                </Text>
                {profile.is_verified ? <VerifiedTick size={18} /> : null}
                {isEarlyAdopter(profile.created_at) ? <EarlyAdopterBadge /> : null}
              </View>
            </View>
          </View>
        </View>

        {/* Clean Details Block Directly Below Hero */}
        <View
          style={{
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            paddingHorizontal: 20,
            paddingTop: 6,
            paddingBottom: 18,
            gap: 10,
          }}
        >
          {mediaNotice ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor:
                  mediaNotice.kind === "error"
                    ? "rgba(239,68,68,0.5)"
                    : "rgba(16,185,129,0.5)",
                backgroundColor:
                  mediaNotice.kind === "error"
                    ? "rgba(239,68,68,0.14)"
                    : "rgba(16,185,129,0.14)",
                paddingHorizontal: 11,
                paddingVertical: 7,
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  fontWeight: "600",
                  color: mediaNotice.kind === "error" ? "#fca5a5" : "#6ee7b7",
                }}
              >
                {mediaNotice.text}
              </Text>
              <Pressable
                onPress={() => setMediaNotice(null)}
                accessibilityLabel="Dismiss message"
                hitSlop={8}
                style={{ padding: 2 }}
              >
                <X
                  size={14}
                  color={mediaNotice.kind === "error" ? "#fca5a5" : "#6ee7b7"}
                />
              </Pressable>
            </View>
          ) : null}

          <Text style={{ fontSize: 14, color: "#9e9890", fontWeight: "500" }}>
            @{profile.username}
          </Text>

          {profile.bio ? (
            <Text style={{ fontSize: 14.5, lineHeight: 21, color: "#f5f0e6" }}>
              {profile.bio}
            </Text>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
            {joinedLabel ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Calendar size={13} color="#c8a34b" />
                <Text style={{ fontSize: 13, color: "#b5b0a8" }}>
                  Joined {joinedLabel}
                </Text>
              </View>
            ) : null}
            {profile.location ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <MapPin size={13} color="#c8a34b" />
                <Text style={{ fontSize: 13, color: "#b5b0a8" }}>
                  {profile.location}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 22, paddingTop: 2 }}>
            <Text style={{ fontSize: 13.5, color: "#9e9890" }}>
              <Text style={{ fontWeight: "800", color: "#ffffff", fontSize: 15 }}>
                {profile.following_count ?? 0}
              </Text>{" "}
              Following
            </Text>
            <Text style={{ fontSize: 13.5, color: "#9e9890" }}>
              <Text style={{ fontWeight: "800", color: "#ffffff", fontSize: 15 }}>
                {profile.followers_count ?? 0}
              </Text>{" "}
              Followers
            </Text>
          </View>

          {socialEntries.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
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
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                  }}
                >
                  <ExternalLink size={11} color="#fa8231" />
                  <Text style={{ fontSize: 11.5, fontWeight: "600", color: "#fa8231" }}>
                    {PLATFORM_LABELS[platform] ?? platform}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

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
                    borderColor: "#3d3420",
                    backgroundColor: "#131315",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                  }}
                >
                  <Award size={12} color="#c8a34b" />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: "#e8dec8",
                      textTransform: "capitalize",
                    }}
                  >
                    {b.badge_type.replace(/[_-]+/g, " ")}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Follow button only for other users' profiles (owner uses top-right doodled Settings icon) */}
          {!isOwn ? (
            <View style={{ paddingTop: 4 }}>
              <Pressable
                onPress={handleFollowToggle}
                disabled={followLoading}
                style={({ pressed }) => [
                  {
                    width: "100%",
                    borderRadius: 999,
                    backgroundColor: profile.is_following ? "#131315" : "#fa8231",
                    borderWidth: profile.is_following ? 1.3 : 0,
                    borderColor: "#2e2c2a",
                    paddingVertical: 12,
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#ffffff" }}>
                  {followLoading
                    ? "..."
                    : profile.is_following
                      ? "Following"
                      : "Follow"}
                </Text>
              </Pressable>
            </View>
          ) : null}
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

      <VideoTrimModal
        visible={Boolean(trimTarget)}
        videoFile={trimTarget?.file ?? null}
        durationSec={trimTarget?.durationSec ?? 5}
        uploading={bgUploading}
        externalError={trimUploadError}
        onCancel={() => {
          setTrimUploadError(null);
          setTrimTarget(null);
        }}
        onConfirm={(blob, dur) => void handleConfirmTrimmedVideo(blob, dur)}
      />

      {/* Camera Action Sheet: 4 clear photo/video options */}
      <Modal
        visible={mediaMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMediaMenuOpen(false)}
      >
        <Pressable
          onPress={() => setMediaMenuOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.75)",
            justifyContent: "flex-end",
            alignItems: "center",
            padding: 16,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 420,
              borderRadius: 22,
              borderWidth: 1.4,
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
                marginBottom: 2,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
                Profile Media
              </Text>
              <Pressable
                onPress={() => setMediaMenuOpen(false)}
                accessibilityLabel="Close menu"
                hitSlop={8}
              >
                <X size={18} color="#9e9890" />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                setMediaMenuOpen(false);
                void handlePickAvatar();
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderRadius: 14,
                backgroundColor: "#0a0a0b",
                borderWidth: 1,
                borderColor: "rgba(250,130,49,0.45)",
                padding: 14,
              }}
            >
              <Camera size={18} color="#fa8231" />
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#f5f0e6" }}>
                Update profile photo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setMediaMenuOpen(false);
                void handlePickBackgroundVideo();
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderRadius: 14,
                backgroundColor: "#0a0a0b",
                borderWidth: 1,
                borderColor: "rgba(200,163,75,0.45)",
                padding: 14,
              }}
            >
              <Film size={18} color="#c8a34b" />
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#f5f0e6" }}>
                Update background video
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!profile.avatar_url) return;
                setMediaMenuOpen(false);
                void handleRemoveAvatar();
              }}
              disabled={!profile.avatar_url}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderRadius: 14,
                backgroundColor: "#0a0a0b",
                borderWidth: 1,
                borderColor: profile.avatar_url
                  ? "rgba(239,68,68,0.35)"
                  : "#262523",
                padding: 14,
                opacity: profile.avatar_url ? 1 : 0.45,
              }}
            >
              <Trash2 size={18} color={profile.avatar_url ? "#fca5a5" : "#9e9890"} />
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color: profile.avatar_url ? "#fca5a5" : "#9e9890",
                }}
              >
                Remove profile photo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!profile.hero_video_url && !profile.hero_image_url) return;
                setMediaMenuOpen(false);
                void handleClearHeroMedia();
              }}
              disabled={!profile.hero_video_url && !profile.hero_image_url}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderRadius: 14,
                backgroundColor: "#0a0a0b",
                borderWidth: 1,
                borderColor:
                  profile.hero_video_url || profile.hero_image_url
                    ? "rgba(239,68,68,0.35)"
                    : "#262523",
                padding: 14,
                opacity: profile.hero_video_url || profile.hero_image_url ? 1 : 0.45,
              }}
            >
              <Trash2
                size={18}
                color={
                  profile.hero_video_url || profile.hero_image_url
                    ? "#fca5a5"
                    : "#9e9890"
                }
              />
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color:
                    profile.hero_video_url || profile.hero_image_url
                      ? "#fca5a5"
                      : "#9e9890",
                }}
              >
                Remove background video
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
