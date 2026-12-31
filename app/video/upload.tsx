import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Film, Upload, X, Zap } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { DoodleLoader } from "@/components/ui/DoodleLoader";
import { MAX_POST_MEDIA_BYTES, uploadPostMedia } from "@/lib/data/mediaUpload";
import { createPost } from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";

const CATEGORIES = ["Tech", "Music", "Vlogs", "Design", "Gaming", "News"] as const;

export default function VideoUploadScreen() {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ kind?: string }>();
  const { user, isAuthenticated } = useAuth();

  const [kind, setKind] = useState<"video" | "reel">(
    params.kind === "reel" ? "reel" : "video"
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("Tech");
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<Blob | undefined>(undefined);
  const [videoMime, setVideoMime] = useState<string | undefined>(undefined);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "ok"; text: string } | null>(
    null
  );

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = kind === "reel" ? "Upload Reel — Postrama" : "Upload Video — Postrama";
    }
  }, [kind]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    return () => {
      if (Platform.OS === "web" && videoUri?.startsWith("blob:")) {
        URL.revokeObjectURL(videoUri);
      }
    };
  }, [videoUri]);

  const handlePickVideo = async () => {
    setNotice(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "video/mp4,video/webm,video/quicktime,video/*";
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) return;
          if (file.size > MAX_POST_MEDIA_BYTES) {
            setNotice({
              kind: "error",
              text: "That video is too large. Try a shorter clip.",
            });
            return;
          }
          setVideoFile(file);
          setVideoMime(file.type);
          setVideoUri(URL.createObjectURL(file));
        };
        input.click();
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setNotice({ kind: "error", text: "Allow media access to pick a video." });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        quality: 0.8,
      });
      if (!picked.canceled && picked.assets[0]) {
        const asset = picked.assets[0];
        if (asset.fileSize && asset.fileSize > MAX_POST_MEDIA_BYTES) {
          setNotice({
            kind: "error",
            text: "That video is too large. Try a shorter clip.",
          });
          return;
        }
        setVideoUri(asset.uri);
        setVideoMime(asset.mimeType ?? undefined);
        setVideoFile(undefined);
      }
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not select video.",
      });
    }
  };

  const handlePublish = async () => {
    setNotice(null);
    if (!isAuthenticated || !user?.id) {
      router.push({ pathname: "/auth", params: { next: "/video/upload" } });
      return;
    }
    if (!videoUri) {
      setNotice({ kind: "error", text: "Please select a video first." });
      return;
    }
    if (!title.trim()) {
      setNotice({ kind: "error", text: "Please add a title." });
      return;
    }

    setPublishing(true);
    try {
      const uploaded = await uploadPostMedia(user.id, {
        file: videoFile,
        uri: videoUri,
        kind: "video",
        mimeType: videoMime,
      });

      // Tag reels cleanly with #shorts / #reel + category so /video & /video/reels filter accurately
      const tagSuffix =
        kind === "reel"
          ? `\n\n#shorts #${category.toLowerCase()}`
          : `\n\n#${category.toLowerCase()}`;
      const finalContent = `${description.trim()}${tagSuffix}`.trim();

      await createPost({
        userId: user.id,
        title: title.trim(),
        content: finalContent,
        mediaUrls: [uploaded.url],
        mediaType: "video",
      });

      await queryClient.invalidateQueries({ queryKey: ["video-hub-posts"] });
      await queryClient.invalidateQueries({ queryKey: ["video-reels-posts"] });
      await queryClient.invalidateQueries({ queryKey: ["video-channel-posts"] });
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });

      router.replace(kind === "reel" ? "/video/reels" : "/video");
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not publish video.",
      });
    } finally {
      setPublishing(false);
    }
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
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 60,
          alignItems: "center",
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: "100%", maxWidth: 620, gap: 16 }}>
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/video")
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
                <Text style={{ fontSize: 18, fontWeight: "900", color: "#f5f0e6" }}>
                  {kind === "reel" ? "Upload Short" : "Upload Video"}
                </Text>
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
          </View>

          {/* Format Toggle */}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              onPress={() => setKind("video")}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderRadius: 999,
                paddingVertical: 10,
                backgroundColor:
                  kind === "video" ? "rgba(250,130,49,0.16)" : "#131315",
                borderWidth: 1.2,
                borderColor: kind === "video" ? "#fa8231" : "#2e2c2a",
              }}
            >
              <Film size={15} color={kind === "video" ? "#fa8231" : "#9e9890"} />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "800",
                  color: kind === "video" ? "#fa8231" : "#f5f0e6",
                }}
              >
                Video
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setKind("reel")}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderRadius: 999,
                paddingVertical: 10,
                backgroundColor:
                  kind === "reel" ? "rgba(200,163,75,0.16)" : "#131315",
                borderWidth: 1.2,
                borderColor: kind === "reel" ? "#c8a34b" : "#2e2c2a",
              }}
            >
              <Zap
                size={15}
                color={kind === "reel" ? "#c8a34b" : "#9e9890"}
                fill={kind === "reel" ? "#c8a34b" : "none"}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "800",
                  color: kind === "reel" ? "#c8a34b" : "#f5f0e6",
                }}
              >
                Shorts / Reel
              </Text>
            </Pressable>
          </View>

          {notice ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "rgba(239,68,68,0.5)",
                backgroundColor: "rgba(239,68,68,0.14)",
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ flex: 1, fontSize: 12, color: "#fca5a5" }}>
                {notice.text}
              </Text>
              <Pressable onPress={() => setNotice(null)} hitSlop={8}>
                <X size={14} color="#fca5a5" />
              </Pressable>
            </View>
          ) : null}

          {/* Zine Upload Card */}
          <View style={{ position: "relative" }}>
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 4,
                left: 4,
                right: -4,
                bottom: -4,
                borderRadius: 24,
                backgroundColor: "#c8a34b",
              }}
            />
            <View
              style={{
                borderRadius: 22,
                borderWidth: 1.5,
                borderColor: "#2e2c2a",
                backgroundColor: "#131315",
                padding: 16,
                gap: 14,
                position: "relative",
              }}
            >
              {/* Video Picker / Preview */}
              {videoUri ? (
                <View
                  style={{
                    borderRadius: 16,
                    overflow: "hidden",
                    backgroundColor: "#000000",
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    position: "relative",
                  }}
                >
                  {Platform.OS === "web" ? (
                    React.createElement("video", {
                      src: videoUri,
                      controls: true,
                      playsInline: true,
                      style: {
                        width: "100%",
                        maxHeight: kind === "reel" ? 360 : 280,
                        objectFit: "contain",
                        display: "block",
                        backgroundColor: "#000000",
                      },
                    })
                  ) : (
                    <View
                      style={{
                        height: 150,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ color: "#f5f0e6", fontWeight: "700" }}>
                        Video selected
                      </Text>
                    </View>
                  )}
                  <Pressable
                    onPress={() => {
                      setVideoUri(null);
                      setVideoFile(undefined);
                    }}
                    style={{
                      position: "absolute",
                      top: 10,
                      right: 10,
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
                  onPress={() => void handlePickVideo()}
                  style={({ pressed }) => [
                    {
                      borderRadius: 18,
                      borderWidth: 1.5,
                      borderStyle: "dashed",
                      borderColor: "rgba(250,130,49,0.55)",
                      backgroundColor: "rgba(250,130,49,0.08)",
                      paddingVertical: 38,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Upload size={26} color="#fa8231" />
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
                    Select {kind === "reel" ? "short video" : "video"}
                  </Text>
                </Pressable>
              )}

              {/* Title */}
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                  Title
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder={
                    kind === "reel"
                      ? "Catchy title for your short..."
                      : "Give your video a title..."
                  }
                  placeholderTextColor="#6e6a64"
                  style={{
                    borderRadius: 14,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0a0a0b",
                    paddingHorizontal: 13,
                    paddingVertical: 10,
                    fontSize: 14,
                    color: "#f5f0e6",
                  }}
                />
              </View>

              {/* Description */}
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                  Description
                </Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Tell viewers what this is about..."
                  placeholderTextColor="#6e6a64"
                  multiline
                  textAlignVertical="top"
                  style={{
                    minHeight: 84,
                    borderRadius: 14,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0a0a0b",
                    paddingHorizontal: 13,
                    paddingVertical: 10,
                    fontSize: 14,
                    color: "#f5f0e6",
                  }}
                />
              </View>

              {/* Category pills */}
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                  Category
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setCategory(cat)}
                        style={{
                          borderRadius: 999,
                          borderWidth: 1.2,
                          borderColor: active ? "#fa8231" : "#2e2c2a",
                          backgroundColor: active ? "#fa8231" : "#0a0a0b",
                          paddingHorizontal: 13,
                          paddingVertical: 6,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: active ? "800" : "600",
                            color: active ? "#ffffff" : "#e8dec8",
                          }}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Publish button */}
              <Pressable
                onPress={() => void handlePublish()}
                disabled={publishing}
                style={({ pressed }) => [
                  {
                    borderRadius: 999,
                    backgroundColor: "#fa8231",
                    paddingVertical: 13,
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: 4,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#ffffff" }}>
                  {publishing
                    ? "Publishing..."
                    : kind === "reel"
                      ? "Publish Short ✦"
                      : "Publish Video ✦"}
                </Text>
              </Pressable>

              {publishing ? (
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: 22,
                    backgroundColor: "rgba(0,0,0,0.8)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <DoodleLoader size={46} label="Publishing..." />
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
