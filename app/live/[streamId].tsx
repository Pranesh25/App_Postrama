import React, { useCallback, useEffect, useRef, useState } from "react";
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
  Send,
  Share2,
  UserPlus,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LiveGuestsModal } from "@/components/live/LiveGuestsModal";
import { LiveStageGrid } from "@/components/live/LiveStageGrid";
import { Avatar } from "@/components/ui/Avatar";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from "@/integrations/supabase/client";
import {
  MAX_LIVE_GUESTS,
  addLiveGuest,
  fetchLiveChat,
  fetchLiveGuests,
  fetchLiveStreamById,
  removeLiveGuest,
  sendLiveChatMessage,
  toggleLiveGuestMute,
  type LiveStreamGuest,
} from "@/lib/data/liveRepository";
import { toggleFollowUser } from "@/lib/data/postRepository";
import type { PublicProfile } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Adaptive Live Stream Room:
 * - Desktop (>= 860px): Viewer A — Twitch Classic Split (16:9 stage + creator bar left, pinned chat right)
 * - Phone (< 860px): Viewer C — TikTok / IG Live Vertical (full-screen stage + floating chat + quick hearts)
 *
 * Includes 2-Layer Auto-Cleanup so abruptly closed tabs never leave ghost LIVE streams:
 * 1. Host heartbeat updates `last_heartbeat_at = now()` every 15 seconds.
 * 2. `pagehide` / `beforeunload` fires a `keepalive: true` REST call to set `is_active = false`.
 */
export default function LiveStreamRoomScreen() {
  const { streamId } = useLocalSearchParams<{ streamId: string }>();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;

  const [msg, setMsg] = useState("");
  const [hearts, setHearts] = useState(0);
  const [sending, setSending] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [guestsModalOpen, setGuestsModalOpen] = useState(false);
  const [busyGuestUserId, setBusyGuestUserId] = useState<string | null>(null);
  const [ending, setEnding] = useState(false);
  const [isFollowingHost, setIsFollowingHost] = useState(false);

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

  const { data: guests = [] } = useQuery({
    queryKey: ["live-guests", streamId],
    queryFn: () => fetchLiveGuests(streamId || ""),
    enabled: Boolean(streamId),
  });

  const hostId = stream?.host?.id ?? "";
  const isHost = Boolean(currentUserId && hostId === currentUserId);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined" && stream?.title) {
      document.title = `${stream.title} — Live on Postrama`;
    }
  }, [stream?.title]);

  // Check follow status for viewer Follow button
  useEffect(() => {
    if (!supabase || !currentUserId || !hostId || isHost) return;
    let active = true;
    void supabase
      .from("follows")
      .select("id")
      .eq("follower_id", currentUserId)
      .eq("following_id", hostId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setIsFollowingHost(Boolean(data));
      });
    return () => {
      active = false;
    };
  }, [currentUserId, hostId, isHost]);

  // Layer 1 + Layer 2 Auto-Cleanup for Hosts (15s heartbeat + instant pagehide/beforeunload exit)
  useEffect(() => {
    if (!isHost || !stream?.is_active || !streamId || !supabase) return;

    const sendHeartbeat = () => {
      void supabase
        ?.from("live_streams")
        .update({ last_heartbeat_at: new Date().toISOString() })
        .eq("id", streamId)
        .eq("user_id", currentUserId);
    };

    sendHeartbeat();
    const timer = setInterval(sendHeartbeat, 15_000);

    // Best-effort keepalive PATCH when host abruptly closes tab/window
    const endStreamOnExit = () => {
      if (Platform.OS !== "web" || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
      void supabase?.auth.getSession().then(({ data }) => {
        const token = data.session?.access_token;
        if (!token) return;
        try {
          void fetch(
            `${SUPABASE_URL}/rest/v1/live_streams?id=eq.${encodeURIComponent(
              streamId
            )}&user_id=eq.${encodeURIComponent(currentUserId)}`,
            {
              method: "PATCH",
              keepalive: true,
              headers: {
                "Content-Type": "application/json",
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${token}`,
                Prefer: "return=minimal",
              },
              body: JSON.stringify({
                is_active: false,
                ended_at: new Date().toISOString(),
              }),
            }
          );
        } catch {
          // Heartbeat expiry (45s) acts as backup
        }
      });
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("pagehide", endStreamOnExit);
      window.addEventListener("beforeunload", endStreamOnExit);
    }

    return () => {
      clearInterval(timer);
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("pagehide", endStreamOnExit);
        window.removeEventListener("beforeunload", endStreamOnExit);
      }
    };
  }, [isHost, stream?.is_active, streamId, currentUserId]);

  // Host local camera preview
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
        if (videoRef.current) videoRef.current.srcObject = media;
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

  // Instant Realtime sync on this stream room + stage guests so viewers see updates with zero refresh
  useEffect(() => {
    if (!supabase || !streamId) return;
    const channel = supabase
      .channel(`live-room-${streamId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "live_streams",
          filter: `id=eq.${streamId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["live-stream", streamId] });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "live_stream_guests",
          filter: `stream_id=eq.${streamId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["live-guests", streamId] });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [streamId, queryClient]);

  const handleAddGuest = useCallback(
    async (profile: PublicProfile) => {
      if (!streamId || !isHost || guests.length >= MAX_LIVE_GUESTS) return;
      const usedSlots = new Set(guests.map((g) => g.slot_index));
      const nextSlot = [1, 2, 3].find((s) => !usedSlots.has(s)) ?? guests.length + 1;
      setBusyGuestUserId(profile.id);
      try {
        await addLiveGuest(streamId, profile.id, nextSlot);
        await queryClient.invalidateQueries({ queryKey: ["live-guests", streamId] });
      } finally {
        setBusyGuestUserId(null);
      }
    },
    [streamId, isHost, guests, queryClient]
  );

  const handleToggleGuestMute = useCallback(
    async (guest: LiveStreamGuest) => {
      if (!streamId || !isHost) return;
      const nextMuted = !guest.is_muted;
      // Instant optimistic toggle
      queryClient.setQueryData<LiveStreamGuest[]>(
        ["live-guests", streamId],
        (old) =>
          Array.isArray(old)
            ? old.map((g) => (g.id === guest.id ? { ...g, is_muted: nextMuted } : g))
            : old
      );
      try {
        await toggleLiveGuestMute(guest.id, nextMuted);
      } catch {
        await queryClient.invalidateQueries({ queryKey: ["live-guests", streamId] });
      }
    },
    [streamId, isHost, queryClient]
  );

  const handleRemoveGuest = useCallback(
    async (guest: LiveStreamGuest) => {
      if (!streamId || !isHost) return;
      // Instant optimistic removal
      queryClient.setQueryData<LiveStreamGuest[]>(
        ["live-guests", streamId],
        (old) => (Array.isArray(old) ? old.filter((g) => g.id !== guest.id) : old)
      );
      try {
        await removeLiveGuest(guest.id);
      } catch {
        await queryClient.invalidateQueries({ queryKey: ["live-guests", streamId] });
      }
    },
    [streamId, isHost, queryClient]
  );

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
      // Immediately evict ended stream from local cache so it vanishes with ZERO delay/refresh
      queryClient.setQueryData(
        ["live-streams-neon"],
        (old: Array<{ id: string }> | undefined) =>
          Array.isArray(old) ? old.filter((s) => s.id !== streamId) : old
      );
      await queryClient.invalidateQueries({ queryKey: ["live-stream", streamId] });
      await queryClient.invalidateQueries({ queryKey: ["live-streams-neon"] });
      router.replace("/live" as Href);
    } finally {
      setEnding(false);
    }
  };

  const handleFollowHost = useCallback(async () => {
    if (!hostId || isHost) return;
    if (!isAuthenticated) {
      router.push({ pathname: "/auth", params: { next: `/live/${streamId}` } });
      return;
    }
    const prev = isFollowingHost;
    setIsFollowingHost(!prev);
    try {
      const next = await toggleFollowUser(hostId, currentUserId, prev);
      setIsFollowingHost(next);
    } catch {
      setIsFollowingHost(prev);
    }
  }, [hostId, isHost, isAuthenticated, isFollowingHost, currentUserId, streamId]);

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

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center" style={{ backgroundColor: "#000000" }}>
        <ActivityIndicator color="#fa8231" />
      </SafeAreaView>
    );
  }

  if (!stream) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center px-6" style={{ backgroundColor: "#000000" }}>
        <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
          Stream not found
        </Text>
      </SafeAreaView>
    );
  }

  const renderStageMedia = () => (
    <LiveStageGrid
      host={stream.host}
      guests={guests}
      isHost={isHost}
      isActive={stream.is_active}
      isDesktop={isDesktop}
      hostMicOn={micOn}
      hostCamOn={camOn}
      camError={camError}
      videoRef={videoRef}
      onToggleGuestMute={(guest) => void handleToggleGuestMute(guest)}
      onRemoveGuest={(guest) => void handleRemoveGuest(guest)}
      onOpenGuestsModal={() => setGuestsModalOpen(true)}
    />
  );

  const renderHostControls = () =>
    isHost && stream.is_active ? (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable
          onPress={() => setGuestsModalOpen(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            borderRadius: 999,
            backgroundColor: guests.length > 0 ? "rgba(250,130,49,0.22)" : "rgba(0,0,0,0.75)",
            borderWidth: 1,
            borderColor: guests.length > 0 ? "#fa8231" : "rgba(255,255,255,0.22)",
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <UserPlus size={14} color={guests.length > 0 ? "#fa8231" : "#fff"} />
          <Text style={{ fontSize: 12, fontWeight: "800", color: "#fff" }}>
            Guests {guests.length}/{MAX_LIVE_GUESTS}
          </Text>
        </Pressable>
        <Pressable
          onPress={toggleMic}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: micOn ? "rgba(0,0,0,0.75)" : "#ef4444",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.22)",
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
            borderColor: "rgba(255,255,255,0.22)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {camOn ? <Camera size={16} color="#fff" /> : <CameraOff size={16} color="#fff" />}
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
    ) : null;

  // VIEWER C — Phone Vertical Full-Screen Overlay
  if (!isDesktop) {
    const recentChat = chat.slice(-5);
    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: "#000000" }}>
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={{ flex: 1, position: "relative", backgroundColor: "#09090b", justifyContent: "center", alignItems: "center" }}>
            {renderStageMedia()}

            {/* Floating Top Bar */}
            <View
              style={{
                position: "absolute",
                top: 12,
                left: 12,
                right: 12,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Pressable
                  onPress={() =>
                    router.canGoBack() ? router.back() : router.replace("/live" as Href)
                  }
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: "rgba(0,0,0,0.65)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ArrowLeft size={16} color="#fff" />
                </Pressable>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    backgroundColor: "rgba(0,0,0,0.65)",
                    paddingLeft: 4,
                    paddingRight: 10,
                    paddingVertical: 4,
                  }}
                >
                  <Avatar
                    sizePx={26}
                    src={stream.host.avatar_url}
                    fallback={stream.host.display_name}
                  />
                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#fff" }}>
                    @{stream.host.username}
                  </Text>
                </View>

                {!isHost ? (
                  <Pressable
                    onPress={() => void handleFollowHost()}
                    style={{
                      borderRadius: 999,
                      backgroundColor: isFollowingHost ? "rgba(0,0,0,0.65)" : "#fa8231",
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "800", color: "#fff" }}>
                      {isFollowingHost ? "Following" : "Follow"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  borderRadius: 999,
                  backgroundColor: stream.is_active ? "#ef4444" : "rgba(0,0,0,0.65)",
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                }}
              >
                <Eye size={11} color="#fff" />
                <Text style={{ fontSize: 11, fontWeight: "900", color: "#fff" }}>
                  {stream.viewer_count}
                </Text>
              </View>
            </View>

            {/* Floating Bottom Chat Bubbles + Comment Bar */}
            <View
              style={{
                position: "absolute",
                bottom: 12,
                left: 12,
                right: 12,
                gap: 8,
              }}
            >
              {recentChat.map((c) => (
                <View
                  key={c.id}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "85%",
                    borderRadius: 14,
                    backgroundColor: "rgba(0,0,0,0.62)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.12)",
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                  }}
                >
                  <Text style={{ fontSize: 12, color: "#fff" }}>
                    <Text style={{ fontWeight: "800", color: "#fa8231" }}>@{c.sender} </Text>
                    {c.content}
                  </Text>
                </View>
              ))}

              {renderHostControls()}

              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TextInput
                  value={msg}
                  onChangeText={setMsg}
                  placeholder="Comment..."
                  placeholderTextColor="#a1a1aa"
                  onSubmitEditing={() => void handleSend()}
                  style={{
                    flex: 1,
                    borderRadius: 999,
                    backgroundColor: "rgba(0,0,0,0.7)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.22)",
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    fontSize: 16,
                    color: "#fff",
                  }}
                />
                <Pressable
                  onPress={() => setHearts((h) => h + 1)}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: "rgba(0,0,0,0.7)",
                    borderWidth: 1,
                    borderColor: "#fa8231",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Heart size={18} color="#fa8231" fill="#fa8231" />
                </Pressable>
                <Pressable
                  onPress={() => setShareOpen(true)}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: "rgba(0,0,0,0.7)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.22)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Share2 size={16} color="#fff" />
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>

        <ShareVideoModal
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          title={stream.title}
          url={`https://postrama.com/live/${streamId}`}
        />

        <LiveGuestsModal
          visible={guestsModalOpen}
          onClose={() => setGuestsModalOpen(false)}
          hostId={hostId}
          guests={guests}
          busyUserId={busyGuestUserId}
          onAddGuest={(profile) => void handleAddGuest(profile)}
          onToggleMute={(guest) => void handleToggleGuestMute(guest)}
          onRemoveGuest={(guest) => void handleRemoveGuest(guest)}
        />
      </SafeAreaView>
    );
  }

  // VIEWER A — Desktop Twitch Classic Split (16:9 Stage + Creator Bar left, Pinned Chat right)
  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: "#000000" }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: "#1f1f22",
        }}
      >
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/live" as Href)
          }
          style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: "#131315",
              borderWidth: 1.2,
              borderColor: "#2e2c2a",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft size={16} color="#f5f0e6" />
          </View>
          <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#9e9890" }}>
            Back to Live
          </Text>
        </Pressable>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              backgroundColor: stream.is_active ? "#ef4444" : "#262523",
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            <Text style={{ fontSize: 10.5, fontWeight: "900", color: "#fff" }}>
              {stream.is_active ? "LIVE" : "REPLAY"}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              borderRadius: 999,
              backgroundColor: "#131315",
              borderWidth: 1,
              borderColor: "#2e2c2a",
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            <Eye size={12} color="#fff" />
            <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#fff" }}>
              {stream.viewer_count}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ flex: 1, flexDirection: "row" }}>
        {/* Left: 16:9 Stage + Creator Follow Bar */}
        <View style={{ flex: 1.85, borderRightWidth: 1, borderRightColor: "#1f1f22" }}>
          <View
            style={{
              flex: 1,
              backgroundColor: "#0a0a0b",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            {renderStageMedia()}
            <View
              style={{
                position: "absolute",
                bottom: 14,
                right: 14,
              }}
            >
              {renderHostControls()}
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 18,
              paddingVertical: 14,
              backgroundColor: "#131315",
              borderTopWidth: 1,
              borderTopColor: "#262523",
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
              <Avatar
                sizePx={44}
                src={stream.host.avatar_url}
                fallback={stream.host.display_name}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "900", color: "#fff" }}>
                  {stream.title}
                </Text>
                <Text style={{ fontSize: 12, color: "#9e9890" }}>
                  @{stream.host.username} · {stream.category}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={() => setHearts((h) => h + 1)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  backgroundColor: "#0a0a0b",
                  borderWidth: 1.2,
                  borderColor: "#fa8231",
                  paddingHorizontal: 13,
                  paddingVertical: 8,
                }}
              >
                <Heart size={14} color="#fa8231" fill="#fa8231" />
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#fff" }}>
                  {hearts}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShareOpen(true)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: "#0a0a0b",
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Share2 size={15} color="#f5f0e6" />
              </Pressable>

              {!isHost ? (
                <Pressable
                  onPress={() => void handleFollowHost()}
                  style={{
                    borderRadius: 999,
                    backgroundColor: isFollowingHost ? "#0a0a0b" : "#fa8231",
                    borderWidth: isFollowingHost ? 1.2 : 0,
                    borderColor: "#2e2c2a",
                    paddingHorizontal: 18,
                    paddingVertical: 9,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#fff" }}>
                    {isFollowingHost ? "Following" : "Follow"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        {/* Right: Pinned Stream Chat */}
        <View style={{ width: 340, backgroundColor: "#000000" }}>
          <ScrollView className="flex-1" contentContainerStyle={{ padding: 14, gap: 8 }}>
            <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#c8a34b", letterSpacing: 0.7 }}>
              STREAM CHAT ({chat.length})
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
              placeholder="Say hi..."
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

      <ShareVideoModal
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        title={stream.title}
        url={`https://postrama.com/live/${streamId}`}
      />

      <LiveGuestsModal
        visible={guestsModalOpen}
        onClose={() => setGuestsModalOpen(false)}
        hostId={hostId}
        guests={guests}
        busyUserId={busyGuestUserId}
        onAddGuest={(profile) => void handleAddGuest(profile)}
        onToggleMute={(guest) => void handleToggleGuestMute(guest)}
        onRemoveGuest={(guest) => void handleRemoveGuest(guest)}
      />
    </SafeAreaView>
  );
}
