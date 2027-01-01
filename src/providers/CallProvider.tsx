import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Mic,
  MicOff,
  MonitorUp,
  Phone,
  PhoneOff,
  Search,
  UserPlus,
  Video,
  VideoOff,
  Volume2,
  X,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/AuthProvider";

export type CallType = "audio" | "video";

export interface CallTarget {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
}

interface IncomingCall {
  callId: string;
  roomName: string;
  callType: CallType;
  conversationId: string | null;
  callerId: string;
  callerName: string;
  callerUsername: string;
  callerAvatar: string | null;
}

interface ActiveCall {
  callId: string;
  roomName: string;
  callType: CallType;
  conversationId: string | null;
  title: string;
  startedAt: number | null;
}

interface CallParticipantTile {
  identity: string;
  name: string;
  isLocal: boolean;
  isSpeaking: boolean;
  hasVideo: boolean;
  hasScreen: boolean;
  videoEl: any | null;
  screenEl: any | null;
}

interface CallContextValue {
  activeCall: ActiveCall | null;
  startCall: (opts: {
    callType: CallType;
    conversationId?: string | null;
    target: CallTarget;
  }) => Promise<void>;
  endCall: () => Promise<void>;
}

const CallContext = createContext<CallContextValue>({
  activeCall: null,
  startCall: async () => {},
  endCall: async () => {},
});

export function useCall() {
  return useContext(CallContext);
}

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";
const MUTED = "#9e9890";
const CARD = "#131315";
const BORDER = "#2e2c2a";

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Web-native LiveKit video/screen element wrapper.
 */
function MediaTrackView({
  trackEl,
  mirror = false,
  contain = false,
}: {
  trackEl: any;
  mirror?: boolean;
  contain?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const container = ref.current;
    if (!container || !trackEl) return;
    container.innerHTML = "";
    trackEl.style.width = "100%";
    trackEl.style.height = "100%";
    trackEl.style.objectFit = contain ? "contain" : "cover";
    trackEl.style.display = "block";
    trackEl.style.transform = mirror ? "scaleX(-1)" : "none";
    if (typeof trackEl.setAttribute === "function") {
      trackEl.setAttribute("playsinline", "true");
      trackEl.setAttribute("webkit-playsinline", "true");
    }
    container.appendChild(trackEl);
    return () => {
      if (container.contains(trackEl)) container.removeChild(trackEl);
    };
  }, [trackEl, mirror, contain]);

  if (Platform.OS !== "web") return null;
  return React.createElement("div", {
    ref,
    style: { width: "100%", height: "100%", backgroundColor: "#000000" },
  });
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";

  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [callStatus, setCallStatus] = useState<string>("Connecting…");
  const [callError, setCallError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [audioHint, setAudioHint] = useState<string | null>(null);
  const [remoteAudioCount, setRemoteAudioCount] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [tiles, setTiles] = useState<CallParticipantTile[]>([]);

  // Audio Device Switcher (enumerateDevices for mic/speaker routing on PWA & web)
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [audioInputs, setAudioInputs] = useState<{ deviceId: string; label: string }[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<{ deviceId: string; label: string }[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string>("");
  const [selectedOutputId, setSelectedOutputId] = useState<string>("");

  // Add Participant modal (up to 6 total)
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteQuery, setInviteQuery] = useState("");
  const [inviteResults, setInviteResults] = useState<
    { id: string; username: string; display_name: string; avatar_url: string | null }[]
  >([]);
  const [inviteBusy, setInviteBusy] = useState<string | null>(null);

  const refreshAudioDevices = useCallback(async () => {
    if (
      Platform.OS !== "web" ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.enumerateDevices
    ) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices
        .filter((d) => d.kind === "audioinput")
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
        }));
      const outputs = devices
        .filter((d) => d.kind === "audiooutput")
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Speaker ${i + 1}`,
        }));
      setAudioInputs(inputs);
      setAudioOutputs(outputs);
    } catch {
      // Ignore enumerateDevices errors on restricted browsers
    }
  }, []);

  useEffect(() => {
    if (!activeCall || Platform.OS !== "web" || typeof navigator === "undefined") return;
    void refreshAudioDevices();
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return;
    const onChange = () => void refreshAudioDevices();
    md.addEventListener("devicechange", onChange);
    return () => md.removeEventListener("devicechange", onChange);
  }, [activeCall, refreshAudioDevices]);

  const handleSelectInputDevice = async (deviceId: string) => {
    setSelectedInputId(deviceId);
    const room = roomRef.current;
    if (room && typeof room.switchActiveDevice === "function") {
      try {
        await room.switchActiveDevice("audioinput", deviceId);
      } catch (err) {
        setCallError(err instanceof Error ? err.message : "Could not switch microphone.");
      }
    }
    setDevicesOpen(false);
  };

  const handleSelectOutputDevice = async (deviceId: string) => {
    setSelectedOutputId(deviceId);
    const room = roomRef.current;
    if (room && typeof room.switchActiveDevice === "function") {
      try {
        await room.switchActiveDevice("audiooutput", deviceId);
      } catch {
        // Fallback to per-element setSinkId below
      }
    }
    audioElsMapRef.current.forEach((el) => {
      const sinkEl = el as HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> };
      if (typeof sinkEl.setSinkId === "function") {
        void sinkEl.setSinkId(deviceId).catch(() => {});
      }
    });
    setDevicesOpen(false);
  };

  const roomRef = useRef<any>(null);
  const audioElsMapRef = useRef<Map<string, HTMLMediaElement>>(new Map());
  const audioHostRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const hadRemoteRef = useRef(false);
  const endingRef = useRef(false);
  const activeCallRef = useRef<ActiveCall | null>(null);
  const elapsedSecRef = useRef(0);

  // Unlock iOS Safari / Android Chrome audio playback synchronously inside a user tap
  const unlockMobileAudio = useCallback(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
          audioCtxRef.current = new AC();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        // Play a 1-sample silent buffer to unlock mobile audio output route
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      }
    } catch {
      // Ignore Web Audio errors
    }
    // Resume any existing remote audio elements
    audioElsMapRef.current.forEach((el) => {
      el.muted = false;
      void el.play().catch(() => {});
    });
  }, []);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    elapsedSecRef.current = elapsedSec;
  }, [elapsedSec]);

  // Timer ticks once call is connected
  useEffect(() => {
    if (!activeCall?.startedAt) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeCall.startedAt!) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [activeCall?.startedAt]);

  // Listen for incoming calls globally via Supabase Realtime
  useEffect(() => {
    if (!supabase || !currentUserId || !isAuthenticated) return;
    const channel = supabase
      .channel(`incoming-calls-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "call_participants",
          filter: `user_id=eq.${currentUserId}`,
        },
        async (payload: any) => {
          const row = payload?.new;
          if (!row || row.status !== "ringing" || !supabase) return;
          if (row.invited_by === currentUserId) return;

          const { data: session } = await (supabase as any)
            .from("call_sessions")
            .select("id, room_name, call_type, conversation_id, created_by, status")
            .eq("id", row.call_id)
            .maybeSingle();
          if (!session || session.status === "ended") return;

          const { data: prof } = await supabase
            .from("public_profiles")
            .select("username, display_name, avatar_url")
            .eq("id", session.created_by)
            .maybeSingle();

          setIncomingCall({
            callId: session.id,
            roomName: session.room_name,
            callType: session.call_type,
            conversationId: session.conversation_id ?? null,
            callerId: session.created_by,
            callerName: prof?.display_name ?? prof?.username ?? "Member",
            callerUsername: prof?.username ?? "member",
            callerAvatar: prof?.avatar_url ?? null,
          });
        }
      )
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [currentUserId, isAuthenticated]);

  const attachRemoteAudioTrack = useCallback((track: any) => {
    if (Platform.OS !== "web" || !track || track.kind !== "audio") return;
    const key = track.sid || `${track.source ?? "audio"}_${Math.random()}`;
    const existing = audioElsMapRef.current.get(key);
    if (existing) {
      // Ensure it is mounted inside the active call modal if host is ready
      if (audioHostRef.current && existing.parentElement !== audioHostRef.current) {
        audioHostRef.current.appendChild(existing);
      }
      return;
    }
    try {
      let audioEl: HTMLMediaElement;
      if (track.mediaStreamTrack && typeof MediaStream !== "undefined") {
        audioEl = document.createElement("audio");
        audioEl.srcObject = new MediaStream([track.mediaStreamTrack]);
      } else {
        audioEl = track.attach() as HTMLMediaElement;
      }
      audioEl.autoplay = true;
      audioEl.muted = false;
      (audioEl as any).playsInline = true;
      audioEl.setAttribute("autoplay", "true");
      audioEl.setAttribute("playsinline", "true");
      audioEl.setAttribute("webkit-playsinline", "true");
      audioEl.volume = 1;
      audioEl.style.position = "fixed";
      audioEl.style.bottom = "0px";
      audioEl.style.right = "0px";
      audioEl.style.width = "1px";
      audioEl.style.height = "1px";
      audioEl.style.opacity = "0";
      audioEl.style.pointerEvents = "none";
      const host = audioHostRef.current ?? document.body;
      host.appendChild(audioEl);
      audioElsMapRef.current.set(key, audioEl);
      setRemoteAudioCount(audioElsMapRef.current.size);
      const p = audioEl.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          setAudioHint(null);
        }).catch((err: unknown) => {
          setAudioBlocked(true);
          setAudioHint(err instanceof Error ? err.message : "Tap to allow audio");
        });
      }
    } catch (err) {
      setAudioBlocked(true);
      setAudioHint(err instanceof Error ? err.message : "Tap to allow audio");
    }
  }, []);

  const rebuildTiles = useCallback(
    (room: any) => {
      if (!room) {
        setTiles([]);
        return;
      }
      const list: CallParticipantTile[] = [];
      const allParticipants = [
        room.localParticipant,
        ...Array.from(room.remoteParticipants.values()),
      ];

      for (const p of allParticipants) {
        let videoEl: any | null = null;
        let screenEl: any | null = null;
        const pubs = Array.from((p.trackPublications?.values?.() ?? []) as any[]);
        for (const pub of pubs) {
          const track = pub?.track;
          if (!track || pub.isMuted) continue;
          if (track.kind === "video") {
            const el = track.attach();
            if (pub.source === "screen_share") screenEl = el;
            else videoEl = el;
          } else if (track.kind === "audio" && !p.isLocal) {
            attachRemoteAudioTrack(track);
          }
        }
        list.push({
          identity: p.identity,
          name: p.name || (p.isLocal ? "You" : "Member"),
          isLocal: Boolean(p.isLocal),
          isSpeaking: Boolean(p.isSpeaking),
          hasVideo: Boolean(videoEl),
          hasScreen: Boolean(screenEl),
          videoEl,
          screenEl,
        });
      }
      setTiles(list);
    },
    [attachRemoteAudioTrack]
  );

  const detachRemoteAudioTrack = useCallback((track: any) => {
    if (!track) return;
    const key = track.sid;
    if (key && audioElsMapRef.current.has(key)) {
      const el = audioElsMapRef.current.get(key)!;
      try {
        track.detach(el);
      } catch {
        // Ignore
      }
      el.remove();
      audioElsMapRef.current.delete(key);
      setRemoteAudioCount(audioElsMapRef.current.size);
    } else if (typeof track.detach === "function") {
      try {
        track.detach().forEach((el: HTMLElement) => el.remove());
      } catch {
        // Ignore
      }
    }
  }, []);

  const disconnectRoom = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    if (Platform.OS === "web") {
      audioElsMapRef.current.forEach((el) => el.remove());
      audioElsMapRef.current.clear();
      setRemoteAudioCount(0);
    }
    if (room) {
      try {
        await room.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    hadRemoteRef.current = false;
    setAudioBlocked(false);
    setAudioHint(null);
    setTiles([]);
    setScreenSharing(false);
  }, []);

  const finalizeCallClose = useCallback(
    async ({
      reason,
      updateDb,
      logMessage,
    }: {
      reason?: string;
      updateDb: boolean;
      logMessage: boolean;
    }) => {
      if (endingRef.current) return;
      const call = activeCallRef.current;
      if (!call) return;
      endingRef.current = true;
      const duration = elapsedSecRef.current;

      if (reason) {
        setCallStatus(reason);
      }

      await disconnectRoom();
      setActiveCall(null);
      setCallError(null);
      setInviteOpen(false);

      try {
        if (updateDb && supabase && currentUserId) {
          await (supabase as any)
            .from("call_participants")
            .update({ status: "left", left_at: new Date().toISOString() })
            .eq("call_id", call.callId)
            .eq("user_id", currentUserId);

          await (supabase as any)
            .from("call_sessions")
            .update({ status: "ended", ended_at: new Date().toISOString() })
            .eq("id", call.callId);
        }

        if (logMessage && supabase && currentUserId && call.conversationId) {
          const label =
            duration > 0
              ? `${call.callType === "video" ? "Video" : "Audio"} call · ${formatDuration(duration)}`
              : `Missed ${call.callType} call`;
          await supabase.from("messages").insert({
            conversation_id: call.conversationId,
            sender_id: currentUserId,
            content: label,
            message_type: "text",
          });
        }
      } finally {
        endingRef.current = false;
      }
    },
    [currentUserId, disconnectRoom]
  );

  // Realtime listener to close the call immediately if the other party ends or declines it
  useEffect(() => {
    if (!activeCall?.callId || !supabase || !currentUserId) return;
    const callId = activeCall.callId;
    const channel = supabase
      .channel(`active-call-${callId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "call_sessions",
          filter: `id=eq.${callId}`,
        },
        (payload: any) => {
          if (payload?.new?.status === "ended") {
            void finalizeCallClose({
              reason: "Call ended",
              updateDb: false,
              logMessage: false,
            });
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "call_participants",
          filter: `call_id=eq.${callId}`,
        },
        async (payload: any) => {
          const row = payload?.new;
          if (!row || row.user_id === currentUserId) return;
          if (row.status !== "declined" && row.status !== "left") return;
          if (!supabase) return;

          const { data: others } = await (supabase as any)
            .from("call_participants")
            .select("user_id, status")
            .eq("call_id", callId)
            .neq("user_id", currentUserId)
            .in("status", ["ringing", "joined"]);

          if (!others || others.length === 0) {
            void finalizeCallClose({
              reason: row.status === "declined" ? "Call declined" : "Call ended",
              updateDb: true,
              logMessage: false,
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [activeCall?.callId, currentUserId, finalizeCallClose]);

  const connectToLiveKit = useCallback(
    async (roomName: string, callType: CallType, callId: string) => {
      if (!supabase) return;
      if (Platform.OS !== "web") {
        setCallError("Live WebRTC calling currently runs on web (postrama.com).");
        return;
      }

      hadRemoteRef.current = false;
      endingRef.current = false;
      setAudioBlocked(false);
      setCallStatus("Connecting…");
      setCallError(null);

      const { data: tokenRes, error: tokenErr } = await supabase.functions.invoke(
        "livekit-token",
        { body: { roomName, mode: "call" } }
      );

      if (tokenErr || !tokenRes?.token || !tokenRes?.url) {
        setCallError(
          tokenRes?.error ||
            "LiveKit isn't configured yet. Add LIVEKIT_URL, LIVEKIT_API_KEY & LIVEKIT_API_SECRET in Supabase Secrets."
        );
        setCallStatus("Setup needed");
        return;
      }

      const lk = await import("livekit-client");
      const room = new lk.Room({
        adaptiveStream: true,
        dynacast: true,
        webAudioMix: false,
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(selectedInputId ? { deviceId: { exact: selectedInputId } } : {}),
        },
      });
      roomRef.current = room;

      const sync = () => rebuildTiles(room);
      room.on(lk.RoomEvent.Reconnecting, () => setCallStatus("Reconnecting…"));
      room.on(lk.RoomEvent.SignalReconnecting, () => setCallStatus("Reconnecting signal…"));
      room.on(lk.RoomEvent.Reconnected, () => {
        setCallStatus("Connected");
        sync();
      });
      room.on(lk.RoomEvent.MediaDevicesError, (err: Error) => {
        setCallError(err?.message || "Audio/video device error. Check mic permissions.");
      });
      room.on(lk.RoomEvent.ParticipantConnected, () => {
        hadRemoteRef.current = true;
        sync();
      });
      room.on(lk.RoomEvent.ParticipantDisconnected, () => {
        sync();
        // Auto-end 1-on-1 call if everyone else dropped/left
        if (hadRemoteRef.current && room.remoteParticipants.size === 0) {
          void finalizeCallClose({
            reason: "Call ended",
            updateDb: true,
            logMessage: false,
          });
        }
      });
      room.on(lk.RoomEvent.AudioPlaybackStatusChanged, () => {
        setAudioBlocked(!room.canPlaybackAudio);
      });
      room.on(lk.RoomEvent.TrackPublished, sync);
      room.on(lk.RoomEvent.TrackUnpublished, sync);
      room.on(lk.RoomEvent.TrackMuted, sync);
      room.on(lk.RoomEvent.TrackUnmuted, sync);
      room.on(lk.RoomEvent.ActiveSpeakersChanged, sync);
      room.on(lk.RoomEvent.LocalTrackPublished, sync);
      room.on(lk.RoomEvent.LocalTrackUnpublished, sync);
      room.on(lk.RoomEvent.TrackSubscribed, (track: any) => {
        if (track.kind === "audio") {
          attachRemoteAudioTrack(track);
        }
        sync();
      });
      room.on(lk.RoomEvent.TrackUnsubscribed, (track: any) => {
        if (track.kind === "audio") {
          detachRemoteAudioTrack(track);
        }
        sync();
      });

      await room.connect(tokenRes.url, tokenRes.token, {
        rtcConfig: { iceTransportPolicy: "all" },
      });

      // Unlock browser audio playback immediately
      try {
        await room.startAudio();
        setAudioBlocked(!room.canPlaybackAudio);
      } catch {
        setAudioBlocked(true);
      }

      // Attach any remote audio tracks that were already subscribed on connect
      if (room.remoteParticipants.size > 0) {
        hadRemoteRef.current = true;
        room.remoteParticipants.forEach((participant: any) => {
          participant.trackPublications?.forEach?.((pub: any) => {
            if (pub?.track && pub.track.kind === "audio") {
              attachRemoteAudioTrack(pub.track);
            }
          });
        });
      }

      try {
        await room.localParticipant.setMicrophoneEnabled(true);
        setMuted(false);
        void refreshAudioDevices();
      } catch {
        setMuted(true);
        setCallError("Microphone permission denied. Allow mic access in your browser.");
      }

      if (callType === "video") {
        try {
          await room.localParticipant.setCameraEnabled(true);
          setCamOff(false);
        } catch {
          setCamOff(true);
        }
      } else {
        setCamOff(true);
      }

      await (supabase as any)
        .from("call_participants")
        .update({ status: "joined", joined_at: new Date().toISOString() })
        .eq("call_id", callId)
        .eq("user_id", currentUserId);

      await (supabase as any)
        .from("call_sessions")
        .update({ status: "active", started_at: new Date().toISOString() })
        .eq("id", callId);

      setActiveCall((prev) =>
        prev && prev.callId === callId ? { ...prev, startedAt: Date.now() } : prev
      );
      setCallStatus("Connected");
      sync();
    },
    [
      currentUserId,
      rebuildTiles,
      attachRemoteAudioTrack,
      detachRemoteAudioTrack,
      finalizeCallClose,
      selectedInputId,
      refreshAudioDevices,
    ]
  );

  // Inside startCall / acceptIncoming BEFORE any await so PWAs hold BOTH mic + speaker permission
  const primeMediaGesture = useCallback(() => {
    unlockMobileAudio();
    if (
      Platform.OS === "web" &&
      typeof navigator !== "undefined" &&
      navigator.mediaDevices?.getUserMedia
    ) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          // Immediately stop the probe tracks; LiveKit creates the real call track
          stream.getTracks().forEach((t) => t.stop());
        })
        .catch(() => {
          // Real error will be surfaced by setMicrophoneEnabled below
        });
    }
  }, [unlockMobileAudio]);

  const startCall = useCallback(
    async ({
      callType,
      conversationId,
      target,
    }: {
      callType: CallType;
      conversationId?: string | null;
      target: CallTarget;
    }) => {
      if (!supabase || !currentUserId) return;
      // Must run synchronously inside user tap BEFORE any await for iOS/Android PWA audio + mic
      primeMediaGesture();
      const roomName = `call_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

      const { data: session, error } = await (supabase as any)
        .from("call_sessions")
        .insert({
          conversation_id: conversationId ?? null,
          room_name: roomName,
          created_by: currentUserId,
          call_type: callType,
          status: "ringing",
          max_participants: 6,
        })
        .select("id, room_name")
        .single();

      if (error || !session) {
        if (Platform.OS === "web") window.alert(error?.message || "Could not start call.");
        return;
      }

      await (supabase as any).from("call_participants").insert([
        {
          call_id: session.id,
          user_id: currentUserId,
          invited_by: currentUserId,
          status: "joined",
          joined_at: new Date().toISOString(),
        },
        {
          call_id: session.id,
          user_id: target.userId,
          invited_by: currentUserId,
          status: "ringing",
        },
      ]);

      setActiveCall({
        callId: session.id,
        roomName: session.room_name,
        callType,
        conversationId: conversationId ?? null,
        title: target.displayName,
        startedAt: null,
      });

      await connectToLiveKit(session.room_name, callType, session.id);
    },
    [currentUserId, connectToLiveKit, primeMediaGesture]
  );

  const acceptIncoming = useCallback(async () => {
    if (!incomingCall) return;
    // Must run synchronously inside user tap BEFORE any await for iOS/Android PWA audio + mic
    primeMediaGesture();
    const call = incomingCall;
    setIncomingCall(null);
    setActiveCall({
      callId: call.callId,
      roomName: call.roomName,
      callType: call.callType,
      conversationId: call.conversationId,
      title: call.callerName,
      startedAt: null,
    });
    await connectToLiveKit(call.roomName, call.callType, call.callId);
  }, [incomingCall, connectToLiveKit, primeMediaGesture]);

  const declineIncoming = useCallback(async () => {
    if (!incomingCall || !supabase || !currentUserId) return;
    const id = incomingCall.callId;
    setIncomingCall(null);
    await (supabase as any)
      .from("call_participants")
      .update({ status: "declined", left_at: new Date().toISOString() })
      .eq("call_id", id)
      .eq("user_id", currentUserId);

    // If only 1 other participant was waiting, end the call session immediately
    const { data: remaining } = await (supabase as any)
      .from("call_participants")
      .select("user_id, status")
      .eq("call_id", id)
      .neq("user_id", currentUserId)
      .in("status", ["ringing", "joined"]);
    if (!remaining || remaining.length <= 1) {
      await (supabase as any)
        .from("call_sessions")
        .update({ status: "ended", ended_at: new Date().toISOString() })
        .eq("id", id);
    }
  }, [incomingCall, currentUserId]);

  const endCall = useCallback(async () => {
    await finalizeCallClose({
      reason: "Call ended",
      updateDb: true,
      logMessage: true,
    });
  }, [finalizeCallClose]);

  const handleEnableAudio = () => {
    // 1. Synchronously unlock AudioContext & play EVERY remote audio element inside the native DOM click
    unlockMobileAudio();
    const room = roomRef.current;

    // 2. Rebuild any missing remote audio elements directly from MediaStreamTrack
    if (room) {
      try {
        room.remoteParticipants?.forEach?.((participant: any) => {
          participant.trackPublications?.forEach?.((pub: any) => {
            if (pub?.track && pub.track.kind === "audio") {
              attachRemoteAudioTrack(pub.track);
            }
          });
        });
      } catch {
        // Ignore
      }
    }

    let failed = false;
    let lastErr = "";
    const promises: Promise<void>[] = [];
    audioElsMapRef.current.forEach((el) => {
      try {
        el.muted = false;
        el.volume = 1;
        if (audioHostRef.current && el.parentElement !== audioHostRef.current) {
          audioHostRef.current.appendChild(el);
        }
        const p = el.play();
        if (p && typeof p.then === "function") {
          promises.push(
            p.catch((e: unknown) => {
              failed = true;
              lastErr = e instanceof Error ? e.message : "Audio blocked";
            })
          );
        }
      } catch (e) {
        failed = true;
        lastErr = e instanceof Error ? e.message : "Audio blocked";
      }
    });

    if (room && typeof room.startAudio === "function") {
      promises.push(
        Promise.resolve(room.startAudio()).catch((e: unknown) => {
          failed = true;
          lastErr = e instanceof Error ? e.message : "startAudio blocked";
        })
      );
    }

    void Promise.all(promises).then(() => {
      if (failed) {
        setAudioBlocked(true);
        setAudioHint(lastErr || "Tap again or check phone silent switch");
      } else {
        setAudioBlocked(false);
        setAudioHint(null);
      }
    });
  };

  const toggleMic = async () => {
    unlockMobileAudio();
    const room = roomRef.current;
    if (!room) return;
    const next = !muted;
    await room.localParticipant.setMicrophoneEnabled(!next);
    setMuted(next);
  };

  const toggleCamera = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !camOff;
    await room.localParticipant.setCameraEnabled(!next);
    setCamOff(next);
    rebuildTiles(room);
  };

  const toggleScreenShare = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      const next = !screenSharing;
      await room.localParticipant.setScreenShareEnabled(next);
      setScreenSharing(next);
      rebuildTiles(room);
    } catch {
      // User cancelled screen picker
    }
  };

  // Search users to invite (capped at 6 total participants)
  useEffect(() => {
    if (!inviteOpen || !supabase || !inviteQuery.trim()) {
      setInviteResults([]);
      return;
    }
    const q = inviteQuery.trim();
    const timer = setTimeout(async () => {
      if (!supabase) return;
      const { data } = await supabase
        .from("public_profiles")
        .select("id, username, display_name, avatar_url")
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
        .neq("id", currentUserId)
        .limit(8);
      setInviteResults(
        (data ?? []).map((p) => ({
          id: p.id!,
          username: p.username ?? "member",
          display_name: p.display_name ?? p.username ?? "Member",
          avatar_url: p.avatar_url ?? null,
        }))
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [inviteOpen, inviteQuery, currentUserId]);

  const handleInviteUser = async (targetId: string) => {
    if (!activeCall || !supabase || !currentUserId || inviteBusy) return;
    if (tiles.length >= 6) {
      if (Platform.OS === "web") window.alert("Maximum 6 participants per call.");
      return;
    }
    setInviteBusy(targetId);
    try {
      const { error } = await (supabase as any).from("call_participants").insert({
        call_id: activeCall.callId,
        user_id: targetId,
        invited_by: currentUserId,
        status: "ringing",
      });
      if (error) throw error;
      setInviteOpen(false);
      setInviteQuery("");
    } catch (err) {
      if (Platform.OS === "web") {
        window.alert(err instanceof Error ? err.message : "Could not invite user.");
      }
    } finally {
      setInviteBusy(null);
    }
  };

  const activeScreenTile = tiles.find((t) => t.hasScreen && t.screenEl);

  return (
    <CallContext.Provider value={{ activeCall, startCall, endCall }}>
      {children}

      {/* Global Incoming Call Modal (WhatsApp-style) */}
      <Modal visible={Boolean(incomingCall)} transparent animationType="fade">
        <View style={styles.incomingBackdrop}>
          <View style={styles.incomingCard}>
            <Avatar
              size="lg"
              src={incomingCall?.callerAvatar}
              fallback={incomingCall?.callerName || "U"}
            />
            <Text style={styles.incomingName}>{incomingCall?.callerName}</Text>
            <Text style={styles.incomingSub}>
              Incoming {incomingCall?.callType === "video" ? "Video" : "Audio"} Call…
            </Text>
            <View style={{ flexDirection: "row", gap: 22, marginTop: 14 }}>
              <Pressable onPress={() => void declineIncoming()} style={styles.endBtn}>
                <PhoneOff size={22} color="#ffffff" />
              </Pressable>
              {Platform.OS === "web"
                ? React.createElement(
                    "button",
                    {
                      type: "button",
                      onClick: () => void acceptIncoming(),
                      "aria-label": "Accept call",
                      style: {
                        width: 58,
                        height: 58,
                        borderRadius: 29,
                        border: "none",
                        backgroundColor: "#22c55e",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        touchAction: "manipulation",
                      },
                    },
                    <Phone size={22} color="#111111" />
                  )
                : (
                  <Pressable onPress={() => void acceptIncoming()} style={styles.acceptBtn}>
                    <Phone size={22} color="#111111" />
                  </Pressable>
                )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Full-Screen Active Call Overlay (1-on-1 + up to 6 + Screen Share) */}
      <Modal visible={Boolean(activeCall)} transparent={false} animationType="slide">
        <View style={styles.callScreen}>
          {/* Top Bar */}
          <View style={styles.callHeader}>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.callTitle}>
                {activeCall?.title}
              </Text>
              <Text style={styles.callStatusText}>
                {activeCall?.startedAt
                  ? `${formatDuration(elapsedSec)} · ${tiles.length}/6 in call`
                  : callStatus}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                void refreshAudioDevices();
                setDevicesOpen(true);
              }}
              accessibilityLabel="Audio devices"
              style={[styles.headerAddBtn, { borderColor: BORDER }]}
            >
              <Volume2 size={16} color={GOLD} />
            </Pressable>
            <Pressable
              onPress={() => setInviteOpen(true)}
              accessibilityLabel="Add participant"
              style={styles.headerAddBtn}
            >
              <UserPlus size={16} color={ORANGE} />
              <Text style={{ fontSize: 12, fontWeight: "700", color: ORANGE }}>
                Add
              </Text>
            </Pressable>
          </View>

          {/* Media Area */}
          <View style={styles.mediaArea}>
            {callError ? (
              <View style={styles.errorBox}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: ORANGE, textAlign: "center" }}>
                  {callError}
                </Text>
              </View>
            ) : activeScreenTile ? (
              <View style={{ flex: 1, gap: 10 }}>
                <View style={styles.screenShareStage}>
                  <MediaTrackView trackEl={activeScreenTile.screenEl} contain />
                  <View style={styles.tileBadge}>
                    <Text style={styles.tileBadgeText}>
                      {activeScreenTile.name} is sharing screen
                    </Text>
                  </View>
                </View>
                <ScrollView horizontal contentContainerStyle={{ gap: 8, paddingHorizontal: 4 }}>
                  {tiles.map((t) => (
                    <View
                      key={t.identity}
                      style={[
                        styles.miniTile,
                        t.isSpeaking && { borderColor: ORANGE },
                      ]}
                    >
                      {t.hasVideo ? (
                        <MediaTrackView trackEl={t.videoEl} mirror={t.isLocal} />
                      ) : (
                        <Avatar size="sm" fallback={t.name} />
                      )}
                      <Text numberOfLines={1} style={styles.miniTileName}>
                        {t.isLocal ? "You" : t.name}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : tiles.length === 0 ? (
              <View style={styles.waitingCenter}>
                <ActivityIndicator size="large" color={ORANGE} />
                <Text style={{ color: MUTED, marginTop: 12 }}>{callStatus}</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {tiles.map((t) => (
                  <View
                    key={t.identity}
                    style={[
                      styles.tile,
                      tiles.length <= 2 ? { width: "48%", height: "75%" } : { width: "47%", height: "31%" },
                      t.isSpeaking && { borderColor: ORANGE, borderWidth: 2 },
                    ]}
                  >
                    {t.hasVideo ? (
                      <MediaTrackView trackEl={t.videoEl} mirror={t.isLocal} />
                    ) : (
                      <View style={styles.tileFallback}>
                        <Avatar size="lg" fallback={t.name} />
                      </View>
                    )}
                    <View style={styles.tileBadge}>
                      <Text numberOfLines={1} style={styles.tileBadgeText}>
                        {t.isLocal ? "You" : t.name}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Hidden host inside the active modal for mobile-safe <audio> playback */}
          {Platform.OS === "web"
            ? React.createElement("div", {
                ref: audioHostRef,
                style: {
                  position: "fixed",
                  bottom: 0,
                  right: 0,
                  width: 1,
                  height: 1,
                  opacity: 0,
                  pointerEvents: "none",
                  overflow: "hidden",
                },
              })
            : null}

          {/* Audio Autoplay Unlock Banner — real HTML <button> on web for trusted mobile tap gesture */}
          {audioBlocked && Platform.OS === "web"
            ? React.createElement(
                "button",
                {
                  type: "button",
                  onClick: handleEnableAudio,
                  style: {
                    margin: "8px 16px 0",
                    padding: "12px 16px",
                    borderRadius: "12px",
                    backgroundColor: "rgba(250,130,49,0.22)",
                    border: `1.5px solid ${ORANGE}`,
                    color: ORANGE,
                    fontSize: "14px",
                    fontWeight: 700,
                    textAlign: "center",
                    cursor: "pointer",
                    touchAction: "manipulation",
                    zIndex: 50,
                  },
                },
                `Tap here to enable call audio${remoteAudioCount > 0 ? ` (${remoteAudioCount})` : ""}${audioHint ? ` · ${audioHint}` : ""}`
              )
            : null}

          {/* Bottom Control Bar (WhatsApp-style) */}
          <View style={styles.controlsBar}>
            <Pressable
              onPress={() => void toggleMic()}
              style={[styles.ctrlBtn, muted && styles.ctrlBtnActive]}
            >
              {muted ? <MicOff size={20} color={ORANGE} /> : <Mic size={20} color={TEXT} />}
            </Pressable>

            <Pressable
              onPress={() => void toggleCamera()}
              style={[styles.ctrlBtn, camOff && styles.ctrlBtnActive]}
            >
              {camOff ? <VideoOff size={20} color={ORANGE} /> : <Video size={20} color={TEXT} />}
            </Pressable>

            <Pressable
              onPress={() => void toggleScreenShare()}
              style={[styles.ctrlBtn, screenSharing && styles.ctrlBtnActive]}
            >
              <MonitorUp size={20} color={screenSharing ? ORANGE : TEXT} />
            </Pressable>

            <Pressable onPress={() => void endCall()} style={styles.endBtn}>
              <PhoneOff size={22} color="#ffffff" />
            </Pressable>
          </View>

          {/* Audio Devices Switcher Modal (enumerateDevices mic/speaker selection) */}
          <Modal
            visible={devicesOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setDevicesOpen(false)}
          >
            <Pressable onPress={() => setDevicesOpen(false)} style={styles.incomingBackdrop}>
              <Pressable onPress={() => {}} style={styles.inviteCard}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontSize: 16, fontWeight: "800", color: TEXT }}>
                    Audio Devices
                  </Text>
                  <Pressable onPress={() => setDevicesOpen(false)}>
                    <X size={18} color={TEXT} />
                  </Pressable>
                </View>

                <Text style={{ fontSize: 12, fontWeight: "700", color: GOLD, marginTop: 4 }}>
                  Microphone
                </Text>
                <ScrollView style={{ maxHeight: 130 }}>
                  {audioInputs.length === 0 ? (
                    <Text style={{ fontSize: 12, color: MUTED }}>
                      No microphones detected yet.
                    </Text>
                  ) : (
                    audioInputs.map((d) => (
                      <Pressable
                        key={d.deviceId || d.label}
                        onPress={() => void handleSelectInputDevice(d.deviceId)}
                        style={{
                          paddingVertical: 9,
                          paddingHorizontal: 10,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: selectedInputId === d.deviceId ? ORANGE : BORDER,
                          backgroundColor:
                            selectedInputId === d.deviceId ? "rgba(250,130,49,0.16)" : "#1b1b1e",
                          marginBottom: 6,
                        }}
                      >
                        <Text numberOfLines={1} style={{ fontSize: 13, color: TEXT, fontWeight: "600" }}>
                          {d.label}
                        </Text>
                      </Pressable>
                    ))
                  )}
                </ScrollView>

                {audioOutputs.length > 0 ? (
                  <>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: GOLD, marginTop: 6 }}>
                      Speaker / Output
                    </Text>
                    <ScrollView style={{ maxHeight: 130 }}>
                      {audioOutputs.map((d) => (
                        <Pressable
                          key={d.deviceId || d.label}
                          onPress={() => void handleSelectOutputDevice(d.deviceId)}
                          style={{
                            paddingVertical: 9,
                            paddingHorizontal: 10,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: selectedOutputId === d.deviceId ? ORANGE : BORDER,
                            backgroundColor:
                              selectedOutputId === d.deviceId ? "rgba(250,130,49,0.16)" : "#1b1b1e",
                            marginBottom: 6,
                          }}
                        >
                          <Text numberOfLines={1} style={{ fontSize: 13, color: TEXT, fontWeight: "600" }}>
                            {d.label}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </>
                ) : null}
              </Pressable>
            </Pressable>
          </Modal>

          {/* Add Participant Modal (max 6) */}
          <Modal visible={inviteOpen} transparent animationType="fade" onRequestClose={() => setInviteOpen(false)}>
            <Pressable onPress={() => setInviteOpen(false)} style={styles.incomingBackdrop}>
              <Pressable onPress={() => {}} style={styles.inviteCard}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontSize: 16, fontWeight: "800", color: TEXT }}>
                    Add Participant ({tiles.length}/6)
                  </Text>
                  <Pressable onPress={() => setInviteOpen(false)}>
                    <X size={18} color={TEXT} />
                  </Pressable>
                </View>
                <View style={styles.inviteSearch}>
                  <Search size={14} color={MUTED} />
                  <TextInput
                    value={inviteQuery}
                    onChangeText={setInviteQuery}
                    placeholder="Search @username..."
                    placeholderTextColor={MUTED}
                    style={{ flex: 1, color: TEXT, fontSize: 14 }}
                  />
                </View>
                <ScrollView style={{ maxHeight: 240 }}>
                  {inviteResults.map((u) => (
                    <View key={u.id} style={styles.inviteRow}>
                      <Avatar size="xs" src={u.avatar_url} fallback={u.display_name} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: "700", color: TEXT }}>
                          {u.display_name}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: MUTED }}>@{u.username}</Text>
                      </View>
                      <Pressable
                        onPress={() => void handleInviteUser(u.id)}
                        disabled={inviteBusy === u.id}
                        style={styles.inviteBtn}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "800", color: "#111111" }}>
                          {inviteBusy === u.id ? "..." : "Invite"}
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>
        </View>
      </Modal>
    </CallContext.Provider>
  );
}

const styles = StyleSheet.create({
  incomingBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.88)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  incomingCard: {
    width: "100%",
    maxWidth: 320,
    borderRadius: 24,
    borderWidth: 1.6,
    borderColor: GOLD,
    backgroundColor: CARD,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  incomingName: { fontSize: 20, fontWeight: "800", color: TEXT },
  incomingSub: { fontSize: 13.5, fontWeight: "600", color: ORANGE },
  acceptBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
  },
  endBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
  },
  callScreen: { flex: 1, backgroundColor: "#000000" },
  callHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f22",
    gap: 12,
  },
  callTitle: { fontSize: 17, fontWeight: "800", color: TEXT },
  callStatusText: { fontSize: 12, color: ORANGE, marginTop: 2 },
  headerAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: GOLD,
    backgroundColor: CARD,
  },
  mediaArea: { flex: 1, padding: 12 },
  errorBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  waitingCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  grid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  tile: {
    borderRadius: 18,
    borderWidth: 1.4,
    borderColor: BORDER,
    backgroundColor: CARD,
    overflow: "hidden",
    position: "relative",
    minWidth: 140,
    minHeight: 160,
  },
  tileFallback: { flex: 1, alignItems: "center", justifyContent: "center" },
  tileBadge: {
    position: "absolute",
    bottom: 8,
    left: 8,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tileBadgeText: { fontSize: 11, fontWeight: "700", color: TEXT },
  screenShareStage: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ORANGE,
    overflow: "hidden",
    position: "relative",
  },
  miniTile: {
    width: 110,
    height: 90,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: BORDER,
    backgroundColor: CARD,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  miniTileName: { fontSize: 10, color: TEXT, marginTop: 2 },
  controlsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    paddingVertical: 18,
    borderTopWidth: 1,
    borderTopColor: "#1f1f22",
    backgroundColor: "#0a0a0b",
  },
  ctrlBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.3,
    borderColor: BORDER,
    backgroundColor: CARD,
    alignItems: "center",
    justifyContent: "center",
  },
  ctrlBtnActive: {
    borderColor: ORANGE,
    backgroundColor: "rgba(250,130,49,0.2)",
  },
  inviteCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 18,
    borderWidth: 1.4,
    borderColor: GOLD,
    backgroundColor: CARD,
    padding: 16,
    gap: 12,
  },
  inviteSearch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#0a0a0c",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  inviteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#22201e",
  },
  inviteBtn: {
    backgroundColor: ORANGE,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
