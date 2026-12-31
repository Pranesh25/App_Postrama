import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Eye,
  Heart,
  Mic,
  MicOff,
  Radio,
  Send,
  Share2,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchLiveChat,
  fetchLiveStreamById,
  sendLiveChatMessage,
} from "@/lib/data/liveRepository";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Split Arena Live Stream Room:
 * - Desktop: Live Stage left + Real-time Live Chat right
 * - Mobile: Live Stage top + Live Chat bottom
 * - Host gets real webcam preview (web), Mic/Cam toggles & End Stream button
 */
export default function LiveStreamRoomScreen() {
  const { streamId } = useLocalSearchParams<{ streamId: string }>();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const [msg, setMsg] = useState("");
  const [hearts, setHearts] = useState(0);
  const [sending, setSending] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [ending, setEnding] = useState(false);

  // Host camera/mic preview state (web)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [camError, setCamError] = useState<string | null>(null);

  const { data: stream, isLoading } = useQuery({
    queryKey: ["live-stream", streamId],
    queryFn: () => fetchLiveStreamById(streamId || ""),
    enabled: Boolean(streamId),
  });

  const { data: chat = [] } = useQuery({
    queryKey: ["live-chat", streamId],
    queryFn: () => fetchLiveChat(streamId || ""),
    enabled: Boolean(streamId),
    refetchInterval: 3500,
  });

  const isHost = Boolean(currentUserId && stream?.host?.id === currentUserId);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && stream?.title) {
      document.title = `${stream.title} — Live on Postrama`;
    }
  }, [stream?.title]);

  // Auto-start host local camera preview when broadcaster enters active stream room
  useEffect(() => {
    if (!isHost || !stream?.is_active || Platform.OS !== "web" || typeof navigator === "undefined") {
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) return;
    let cancelled = false;
    void navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((media) => {
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = media;
        if (videoRef.current) {
          videoRef.current.srcObject = media;
        }
      })
      .catch(() => {
        if (!cancelled) setCamError("Allow camera & mic access to preview your broadcast.");
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [isHost, stream?.is_active]);

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleEndStream = async () => {
    if (!supabase || !streamId || !isHost) return;
    setEnding(true);
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      await supabase
        .from("live_streams")
        .update({ is_active: false, ended_at: new Date().toISOString() })
        .eq("id", streamId)
        .eq("user_id", currentUserId);
      await queryClient.invalidateQueries({ queryKey: ["live-stream", streamId] });
      await queryClient.invalidateQueries({ queryKey: ["live-streams-bento"] });
      router.replace("/live" as Href);
    } finally {
      setEnding(false);
    }
  };

  const handleSend = async () => {
    const trimmed = msg.trim();
    if (!trimmed || !streamId || sending) return;
    if (!isAuthenticated || !currentUserId) {
      router.push({ pathname: "/auth", params: { next: `/live/${streamId}` } });
      return;
    }
    setSending(true);
    try {
      await sendLiveChatMessage(streamId, currentUserId, trimmed);
      setMsg("");
      await queryClient.invalidateQueries({ queryKey: ["live-chat", streamId] });
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: "#000000" }}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: "#1f1f22",
          gap: 10,
        }}
      >
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/live" as Href)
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
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "900", color: "#ffffff" }}>
              {stream?.title || "Live Stream"}
            </Text>
            <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
              @{stream?.host.username || "host"} · {stream?.category || "Live"}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              backgroundColor: "#131315",
              borderWidth: 1,
              borderColor: "#2e2c2a",
              paddingHorizontal: 10,
              paddingVertical: 5,
            }}
          >
            <Eye size={12} color={stream?.is_active ? "#ef4444" : "#9e9890"} />
            <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#ffffff" }}>
              {stream?.viewer_count ?? 0}
            </Text>
          </View>

          <Pressable
            onPress={() => setShareOpen(true)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: "#131315",
              borderWidth: 1,
              borderColor: "#2e2c2a",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Share2 size={15} color="#f5f0e6" />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#fa8231" />
          </View>
        ) : !stream ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
              Stream not found
            </Text>
          </View>
        ) : (
          <View style={{ flex: 1, flexDirection: isWide ? "row" : "column" }}>
            {/* STAGE */}
            <View
              style={{
                flex: isWide ? 1.8 : undefined,
                minHeight: isWide ? undefined : 250,
                backgroundColor: "#0a0a0b",
                borderRightWidth: isWide ? 1 : 0,
                borderBottomWidth: isWide ? 0 : 1,
                borderColor: "#1f1f22",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              {isHost && stream.is_active && Platform.OS === "web" && !camError ? (
                React.createElement("video", {
                  ref: videoRef,
                  autoPlay: true,
                  muted: true,
                  playsInline: true,
                  style: {
                    width: "100%",
                    height: "100%",
                    maxHeight: isWide ? "100%" : 280,
                    objectFit: "cover",
                    display: "block",
                    transform: "scaleX(-1)",
                  },
                })
              ) : (
                <View style={{ alignItems: "center", gap: 10, padding: 24 }}>
                  <View
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 32,
                      backgroundColor: stream.is_active
                        ? "rgba(239,68,68,0.16)"
                        : "#131315",
                      borderWidth: 1.4,
                      borderColor: stream.is_active ? "#ef4444" : "#2e2c2a",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Radio size={28} color={stream.is_active ? "#ef4444" : "#9e9890"} />
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: "800", color: "#f5f0e6" }}>
                    {stream.is_active ? "Live Stage" : "Stream Ended"}
                  </Text>
                  {camError ? (
                    <Text style={{ fontSize: 12, color: "#fca5a5", textAlign: "center" }}>
                      {camError}
                    </Text>
                  ) : null}
                </View>
              )}

              {/* Bottom Stage Controls */}
              <View
                style={{
                  position: "absolute",
                  bottom: 14,
                  left: 14,
                  right: 14,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Pressable
                  onPress={() => setHearts((h) => h + 1)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    backgroundColor: "rgba(0,0,0,0.75)",
                    borderWidth: 1,
                    borderColor: "#fa8231",
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                  }}
                >
                  <Heart size={14} color="#fa8231" fill="#fa8231" />
                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#ffffff" }}>
                    Cheer {hearts > 0 ? `(${hearts})` : ""}
                  </Text>
                </Pressable>

                {isHost && stream.is_active ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Pressable
                      onPress={toggleMic}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: micOn ? "rgba(0,0,0,0.75)" : "#ef4444",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.2)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {micOn ? <Mic size={16} color="#fff" /> : <MicOff size={16} color="#fff" />}
                    </Pressable>
                    <Pressable
                      onPress={toggleCam}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: camOn ? "rgba(0,0,0,0.75)" : "#ef4444",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.2)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {camOn ? (
                        <Camera size={16} color="#fff" />
                      ) : (
                        <CameraOff size={16} color="#fff" />
                      )}
                    </Pressable>
                    <Pressable
                      onPress={() => void handleEndStream()}
                      disabled={ending}
                      style={{
                        borderRadius: 999,
                        backgroundColor: "#ef4444",
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "800", color: "#ffffff" }}>
                        {ending ? "Ending..." : "End"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </View>

            {/* LIVE CHAT */}
            <View style={{ flex: 1, backgroundColor: "#000000" }}>
              <ScrollView
                className="flex-1"
                contentContainerStyle={{ padding: 14, gap: 8 }}
              >
                <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#c8a34b", letterSpacing: 0.7 }}>
                  LIVE CHAT ({chat.length})
                </Text>
                {chat.length === 0 ? (
                  <Text style={{ fontSize: 12.5, color: "#6e6a64", paddingVertical: 12 }}>
                    Say hi — start the live chat!
                  </Text>
                ) : (
                  chat.map((c) => (
                    <View
                      key={c.id}
                      style={{
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: "#262523",
                        backgroundColor: "#131315",
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, color: "#f5f0e6", lineHeight: 18 }}>
                        <Text style={{ fontWeight: "800", color: "#fa8231" }}>
                          @{c.sender}{" "}
                        </Text>
                        {c.content}
                      </Text>
                    </View>
                  ))
                )}
              </ScrollView>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderTopWidth: 1,
                  borderTopColor: "#1f1f22",
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <TextInput
                  value={msg}
                  onChangeText={setMsg}
                  placeholder="Say something in chat..."
                  placeholderTextColor="#6e6a64"
                  onSubmitEditing={() => void handleSend()}
                  style={{
                    flex: 1,
                    borderRadius: 999,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#131315",
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    fontSize: 16,
                    color: "#f5f0e6",
                  }}
                />
                <Pressable
                  onPress={() => void handleSend()}
                  disabled={!msg.trim() || sending}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: msg.trim() ? "#fa8231" : "#262523",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Send size={16} color={msg.trim() ? "#ffffff" : "#78736c"} />
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <ShareVideoModal
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        title={stream?.title || "Watch Live on Postrama"}
        url={`https://postrama.com/live/${streamId}`}
      />
    </SafeAreaView>
  );
}
