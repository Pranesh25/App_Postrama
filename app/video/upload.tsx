import React, { useEffect, useState } from "react";
import {
  Image,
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
import {
  ArrowLeft,
  Check,
  Hash,
  Image as ImageIcon,
  ListVideo,
  Plus,
  Upload,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { DoodleLoader } from "@/components/ui/DoodleLoader";
import {
  MAX_POST_MEDIA_BYTES,
  MAX_RAW_PHOTO_INPUT_BYTES,
  uploadPostMedia,
} from "@/lib/data/mediaUpload";
import { createPost } from "@/lib/data/postRepository";
import {
  addVideoToPlaylist,
  createPlaylist,
  fetchUserPlaylists,
  type VideoPlaylistRow,
} from "@/lib/data/videoPlaylists";
import { useAuth } from "@/providers/AuthProvider";

const MAX_HASHTAGS = 7;

type AutoThumb = {
  id: string;
  uri: string;
  blob: Blob;
};

/**
 * Extracts 3 crisp JPEG thumbnail snapshots (15%, 45%, 75%) from an uploaded video on web.
 */
async function extractVideoFramesWeb(videoUrl: string): Promise<AutoThumb[]> {
  if (Platform.OS !== "web" || typeof document === "undefined") return [];

  const video = document.createElement("video");
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  try {
    await new Promise<void>((res, rej) => {
      const t = setTimeout(() => rej(new Error("timeout")), 8000);
      video.onloadedmetadata = () => {
        clearTimeout(t);
        res();
      };
      video.onerror = () => {
        clearTimeout(t);
        rej(new Error("error"));
      };
      video.load();
    });

    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const fractions = [0.15, 0.45, 0.75];
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;
    const scale = Math.min(1, 640 / Math.max(vw, vh, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(2, Math.round(vw * scale));
    canvas.height = Math.max(2, Math.round(vh * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return [];

    const results: AutoThumb[] = [];
    for (let i = 0; i < fractions.length; i++) {
      const seekTime = Math.max(0.1, Math.min(dur - 0.1, dur * fractions[i]));
      await new Promise<void>((res) => {
        const t = setTimeout(res, 2500);
        video.onseeked = () => {
          clearTimeout(t);
          res();
        };
        video.currentTime = seekTime;
      });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob((b) => res(b), "image/jpeg", 0.78)
      );
      if (blob) {
        results.push({
          id: `auto-${i}`,
          uri: URL.createObjectURL(blob),
          blob,
        });
      }
    }
    return results;
  } catch {
    return [];
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

export default function VideoUploadScreen() {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ kind?: string }>();
  const { user, isAuthenticated } = useAuth();

  // Locked to whichever option the user picked in the "+" menu (no switcher tab!)
  const isClip = params.kind === "clip" || params.kind === "reel";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);

  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<Blob | undefined>(undefined);
  const [videoMime, setVideoMime] = useState<string | undefined>(undefined);

  const [autoThumbs, setAutoThumbs] = useState<AutoThumb[]>([]);
  const [extractingThumbs, setExtractingThumbs] = useState(false);
  const [customThumb, setCustomThumb] = useState<{ uri: string; file?: Blob } | null>(null);
  const [selectedThumbId, setSelectedThumbId] = useState<string | null>(null); // "custom" | "auto-0" | "auto-1" | "auto-2"

  // Playlist selection / inline creation (YouTube-style)
  const [playlists, setPlaylists] = useState<VideoPlaylistRow[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState("");
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);

  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "ok"; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!user?.id) return;
    void fetchUserPlaylists(user.id).then(setPlaylists);
  }, [user?.id]);

  const handleCreatePlaylist = async () => {
    if (!user?.id || !newPlaylistTitle.trim() || creatingPlaylist) return;
    setCreatingPlaylist(true);
    try {
      const created = await createPlaylist(user.id, newPlaylistTitle.trim());
      setPlaylists((prev) => [created, ...prev]);
      setSelectedPlaylistId(created.id);
      setNewPlaylistTitle("");
      setShowNewPlaylist(false);
      await queryClient.invalidateQueries({ queryKey: ["video-channel-playlists"] });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not create playlist.",
      });
    } finally {
      setCreatingPlaylist(false);
    }
  };

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = isClip ? "Upload Clip — Postrama" : "Upload Video — Postrama";
    }
  }, [isClip]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    return () => {
      if (Platform.OS === "web") {
        if (videoUri?.startsWith("blob:")) URL.revokeObjectURL(videoUri);
        autoThumbs.forEach((t) => {
          if (t.uri.startsWith("blob:")) URL.revokeObjectURL(t.uri);
        });
      }
    };
  }, [videoUri, autoThumbs]);

  const addHashtag = (raw: string) => {
    const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 28);
    if (!cleaned) {
      setTagInput("");
      return;
    }
    if (hashtags.includes(cleaned)) {
      setTagInput("");
      return;
    }
    if (hashtags.length >= MAX_HASHTAGS) {
      setNotice({
        kind: "error",
        text: `You can add up to ${MAX_HASHTAGS} hashtags.`,
      });
      setTagInput("");
      return;
    }
    setHashtags((prev) => [...prev, cleaned]);
    setTagInput("");
  };

  const removeHashtag = (tag: string) => {
    setHashtags((prev) => prev.filter((t) => t !== tag));
  };

  const prepareAutoThumbs = async (url: string) => {
    if (Platform.OS !== "web") return;
    setExtractingThumbs(true);
    setAutoThumbs([]);
    const frames = await extractVideoFramesWeb(url);
    setAutoThumbs(frames);
    if (frames.length > 0 && !customThumb) {
      setSelectedThumbId(frames[0].id);
    }
    setExtractingThumbs(false);
  };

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
          const url = URL.createObjectURL(file);
          setVideoFile(file);
          setVideoMime(file.type);
          setVideoUri(url);
          setCustomThumb(null);
          setSelectedThumbId(null);
          void prepareAutoThumbs(url);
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

  const handlePickCustomThumbnail = async () => {
    setNotice(null);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/jpeg,image/png,image/webp";
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) return;
          if (file.size > MAX_RAW_PHOTO_INPUT_BYTES) {
            setNotice({
              kind: "error",
              text: "That image is too large. Please pick a smaller image.",
            });
            return;
          }
          const url = URL.createObjectURL(file);
          setCustomThumb({ uri: url, file });
          setSelectedThumbId("custom");
        };
        input.click();
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setNotice({ kind: "error", text: "Allow photo access to pick a thumbnail." });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: isClip ? [9, 16] : [16, 9],
        quality: 0.8,
      });
      if (!picked.canceled && picked.assets[0]?.uri) {
        setCustomThumb({ uri: picked.assets[0].uri });
        setSelectedThumbId("custom");
      }
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not pick thumbnail.",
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
      setNotice({
        kind: "error",
        text: `Please select a ${isClip ? "clip" : "video"} first.`,
      });
      return;
    }
    if (!title.trim()) {
      setNotice({ kind: "error", text: "Please add a title." });
      return;
    }

    setPublishing(true);
    try {
      const uploadedVideo = await uploadPostMedia(user.id, {
        file: videoFile,
        uri: videoUri,
        kind: "video",
        mimeType: videoMime,
      });

      // Upload selected thumbnail (custom photo OR auto-generated frame from video)
      let thumbnailUrl: string | null = null;
      if (selectedThumbId === "custom" && customThumb) {
        const upThumb = await uploadPostMedia(user.id, {
          file: customThumb.file,
          uri: customThumb.uri,
          kind: "image",
        });
        thumbnailUrl = upThumb.url;
      } else if (selectedThumbId?.startsWith("auto-")) {
        const frame = autoThumbs.find((f) => f.id === selectedThumbId);
        if (frame) {
          const upThumb = await uploadPostMedia(user.id, {
            file: frame.blob,
            uri: frame.uri,
            kind: "image",
          });
          thumbnailUrl = upThumb.url;
        }
      }

      const tagList = [
        ...(isClip ? ["shorts"] : []),
        ...hashtags,
      ];
      const tagLine =
        tagList.length > 0 ? `\n\n${tagList.map((t) => `#${t}`).join(" ")}` : "";
      const finalContent = `${description.trim()}${tagLine}`.trim();

      const createdPost = await createPost({
        userId: user.id,
        title: title.trim(),
        content: finalContent,
        mediaUrls: [uploadedVideo.url],
        mediaType: "video",
        thumbnailUrl,
        isClip,
      });

      if (selectedPlaylistId && createdPost?.data?.id) {
        await addVideoToPlaylist(selectedPlaylistId, createdPost.data.id);
        await queryClient.invalidateQueries({ queryKey: ["video-channel-playlists"] });
      }

      await queryClient.invalidateQueries({ queryKey: ["video-hub-posts"] });
      await queryClient.invalidateQueries({ queryKey: ["video-reels-posts"] });
      await queryClient.invalidateQueries({ queryKey: ["video-channel-posts"] });
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });

      router.replace((isClip ? "/video/reels" : "/video") as never);
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not publish.",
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
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/video" as never)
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
                {isClip ? "Upload Clip" : "Upload Video"}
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
                gap: 15,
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
                        maxHeight: isClip ? 360 : 280,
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
                        {isClip ? "Clip selected" : "Video selected"}
                      </Text>
                    </View>
                  )}
                  <Pressable
                    onPress={() => {
                      setVideoUri(null);
                      setVideoFile(undefined);
                      setAutoThumbs([]);
                      setCustomThumb(null);
                      setSelectedThumbId(null);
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
                    Select {isClip ? "clip" : "video"}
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
                  placeholder={isClip ? "Add a title for your clip..." : "Give your video a title..."}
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

              {/* Hashtags (max 7) */}
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                    Hashtags
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: hashtags.length >= MAX_HASHTAGS ? "#fa8231" : "#9e9890" }}>
                    {hashtags.length} / {MAX_HASHTAGS}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    borderRadius: 14,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0a0a0b",
                    paddingHorizontal: 12,
                    gap: 6,
                    opacity: hashtags.length >= MAX_HASHTAGS ? 0.55 : 1,
                  }}
                >
                  <Hash size={14} color="#fa8231" />
                  <TextInput
                    value={tagInput}
                    editable={hashtags.length < MAX_HASHTAGS}
                    onChangeText={(txt) => {
                      if (txt.endsWith(" ") || txt.endsWith(",")) {
                        addHashtag(txt);
                      } else {
                        setTagInput(txt.replace(/[^a-zA-Z0-9_]/g, ""));
                      }
                    }}
                    onSubmitEditing={() => addHashtag(tagInput)}
                    placeholder={
                      hashtags.length >= MAX_HASHTAGS
                        ? "Max 7 hashtags reached"
                        : "Add hashtag & press enter"
                    }
                    placeholderTextColor="#6e6a64"
                    autoCapitalize="none"
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      fontSize: 13.5,
                      color: "#f5f0e6",
                    }}
                  />
                  {tagInput.trim().length > 0 ? (
                    <Pressable
                      onPress={() => addHashtag(tagInput)}
                      style={{
                        borderRadius: 999,
                        backgroundColor: "rgba(250,130,49,0.2)",
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                      }}
                    >
                      <Plus size={14} color="#fa8231" />
                    </Pressable>
                  ) : null}
                </View>

                {hashtags.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                    {hashtags.map((tag) => (
                      <Pressable
                        key={tag}
                        onPress={() => removeHashtag(tag)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          borderRadius: 999,
                          backgroundColor: "rgba(250,130,49,0.14)",
                          borderWidth: 1,
                          borderColor: "rgba(250,130,49,0.45)",
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#fa8231" }}>
                          #{tag}
                        </Text>
                        <X size={12} color="#fa8231" />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>

              {/* Thumbnail Section (YouTube-style: custom upload OR 3 auto frames from video) */}
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                  Thumbnail
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ flexDirection: "row", gap: 10, alignItems: "center" }}
                >
                  {/* Custom Upload Tile */}
                  <Pressable
                    onPress={() => void handlePickCustomThumbnail()}
                    style={{
                      width: 118,
                      height: 70,
                      borderRadius: 12,
                      borderWidth: 1.5,
                      borderStyle: customThumb ? "solid" : "dashed",
                      borderColor:
                        selectedThumbId === "custom"
                          ? "#fa8231"
                          : "rgba(200,163,75,0.5)",
                      backgroundColor: "#0a0a0b",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      position: "relative",
                      gap: 4,
                    }}
                  >
                    {customThumb ? (
                      <>
                        <Image
                          source={{ uri: customThumb.uri }}
                          style={{ width: 118, height: 70 }}
                          resizeMode="cover"
                        />
                        {selectedThumbId === "custom" ? (
                          <View
                            style={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              width: 20,
                              height: 20,
                              borderRadius: 10,
                              backgroundColor: "#fa8231",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Check size={12} color="#ffffff" strokeWidth={3} />
                          </View>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <ImageIcon size={18} color="#c8a34b" />
                        <Text style={{ fontSize: 11, fontWeight: "700", color: "#e8dec8" }}>
                          Upload
                        </Text>
                      </>
                    )}
                  </Pressable>

                  {/* Auto-generated frames from the uploaded video */}
                  {extractingThumbs ? (
                    <View
                      style={{
                        width: 118,
                        height: 70,
                        borderRadius: 12,
                        backgroundColor: "#0a0a0b",
                        borderWidth: 1,
                        borderColor: "#2e2c2a",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontSize: 11, color: "#9e9890" }}>Loading...</Text>
                    </View>
                  ) : (
                    autoThumbs.map((frame) => {
                      const active = selectedThumbId === frame.id;
                      return (
                        <Pressable
                          key={frame.id}
                          onPress={() => setSelectedThumbId(frame.id)}
                          style={{
                            width: 118,
                            height: 70,
                            borderRadius: 12,
                            overflow: "hidden",
                            borderWidth: active ? 2 : 1,
                            borderColor: active ? "#fa8231" : "#2e2c2a",
                            position: "relative",
                          }}
                        >
                          <Image
                            source={{ uri: frame.uri }}
                            style={{ width: 118, height: 70 }}
                            resizeMode="cover"
                          />
                          {active ? (
                            <View
                              style={{
                                position: "absolute",
                                top: 4,
                                right: 4,
                                width: 20,
                                height: 20,
                                borderRadius: 10,
                                backgroundColor: "#fa8231",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Check size={12} color="#ffffff" strokeWidth={3} />
                            </View>
                          ) : null}
                        </Pressable>
                      );
                    })
                  )}
                </ScrollView>
              </View>

              {/* Playlist Picker (pick existing OR create new inline) */}
              <View style={{ gap: 8 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <ListVideo size={14} color="#c8a34b" />
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                      Playlist (optional)
                    </Text>
                  </View>
                  <Pressable onPress={() => setShowNewPlaylist((v) => !v)}>
                    <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#fa8231" }}>
                      {showNewPlaylist ? "Cancel" : "+ New playlist"}
                    </Text>
                  </Pressable>
                </View>

                {showNewPlaylist ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <TextInput
                      value={newPlaylistTitle}
                      onChangeText={setNewPlaylistTitle}
                      placeholder="New playlist name..."
                      placeholderTextColor="#6e6a64"
                      style={{
                        flex: 1,
                        borderRadius: 12,
                        borderWidth: 1.2,
                        borderColor: "#fa8231",
                        backgroundColor: "#0a0a0b",
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        fontSize: 13,
                        color: "#f5f0e6",
                      }}
                    />
                    <Pressable
                      onPress={() => void handleCreatePlaylist()}
                      disabled={creatingPlaylist || !newPlaylistTitle.trim()}
                      style={{
                        borderRadius: 12,
                        backgroundColor: "#fa8231",
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                        {creatingPlaylist ? "..." : "Create"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {playlists.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ flexDirection: "row", gap: 8 }}
                  >
                    <Pressable
                      onPress={() => setSelectedPlaylistId(null)}
                      style={{
                        borderRadius: 999,
                        borderWidth: 1.2,
                        borderColor: selectedPlaylistId === null ? "#c8a34b" : "#2e2c2a",
                        backgroundColor:
                          selectedPlaylistId === null ? "rgba(200,163,75,0.16)" : "#0a0a0b",
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: selectedPlaylistId === null ? "#c8a34b" : "#9e9890",
                        }}
                      >
                        None
                      </Text>
                    </Pressable>
                    {playlists.map((pl) => {
                      const active = selectedPlaylistId === pl.id;
                      return (
                        <Pressable
                          key={pl.id}
                          onPress={() => setSelectedPlaylistId(active ? null : pl.id)}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 5,
                            borderRadius: 999,
                            borderWidth: 1.2,
                            borderColor: active ? "#fa8231" : "#2e2c2a",
                            backgroundColor: active ? "rgba(250,130,49,0.16)" : "#0a0a0b",
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                          }}
                        >
                          {active ? <Check size={12} color="#fa8231" strokeWidth={3} /> : null}
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              color: active ? "#fa8231" : "#f5f0e6",
                            }}
                          >
                            {pl.title}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : !showNewPlaylist ? (
                  <Text style={{ fontSize: 11.5, color: "#6e6a64" }}>
                    No playlists yet. Tap + New playlist to organize this {isClip ? "clip" : "video"}.
                  </Text>
                ) : null}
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
                    : isClip
                      ? "Publish Clip ✦"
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
