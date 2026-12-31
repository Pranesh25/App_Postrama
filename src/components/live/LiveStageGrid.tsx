import React from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Mic, MicOff, Radio, UserMinus } from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import type { LiveStreamGuest } from "@/lib/data/liveRepository";
import type { PublicProfile } from "@/lib/data/types";

interface LiveStageGridProps {
  host: PublicProfile;
  guests: LiveStreamGuest[];
  isHost: boolean;
  isActive: boolean;
  isDesktop: boolean;
  hostMicOn: boolean;
  hostCamOn: boolean;
  camError: string | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onToggleGuestMute: (guest: LiveStreamGuest) => void;
  onRemoveGuest: (guest: LiveStreamGuest) => void;
  onOpenGuestsModal: () => void;
}

const SLOT_LABELS = ["User B", "User C", "User D"];

export function LiveStageGrid({
  host,
  guests,
  isHost,
  isActive,
  isDesktop,
  hostMicOn,
  hostCamOn,
  camError,
  videoRef,
  onToggleGuestMute,
  onRemoveGuest,
  onOpenGuestsModal,
}: LiveStageGridProps) {
  const totalSpeakers = 1 + guests.length;

  const renderHostTile = (compact: boolean) => {
    const showLocalCam =
      isHost && isActive && hostCamOn && Platform.OS === "web" && !camError;

    return (
      <View
        style={{
          flex: 1,
          minHeight: compact ? 140 : 200,
          backgroundColor: "#09090b",
          borderRadius: totalSpeakers > 1 ? 14 : 0,
          borderWidth: totalSpeakers > 1 ? 1.4 : 0,
          borderColor: hostMicOn && isActive ? "#fa8231" : "#262523",
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        {showLocalCam ? (
          React.createElement("video", {
            ref: videoRef,
            autoPlay: true,
            muted: true,
            playsInline: true,
            style: {
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
              transform: "scaleX(-1)",
            },
          })
        ) : (
          <View style={{ alignItems: "center", gap: compact ? 6 : 10, padding: 16 }}>
            <View
              style={{
                borderRadius: 999,
                padding: 3,
                borderWidth: 2,
                borderColor: isActive ? "#fa8231" : "#2e2c2a",
              }}
            >
              {totalSpeakers > 1 ? (
                <Avatar
                  sizePx={compact ? 48 : 68}
                  src={host.avatar_url}
                  fallback={host.display_name}
                />
              ) : (
                <View
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 34,
                    backgroundColor: isActive ? "rgba(239,68,68,0.16)" : "#131315",
                    borderWidth: 1.4,
                    borderColor: isActive ? "#ef4444" : "#2e2c2a",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Radio size={30} color={isActive ? "#ef4444" : "#9e9890"} />
                </View>
              )}
            </View>
            <Text style={{ fontSize: compact ? 12.5 : 15, fontWeight: "800", color: "#f5f0e6" }}>
              {isActive ? (totalSpeakers > 1 ? host.display_name : "Live Stage") : "Stream Ended"}
            </Text>
            {camError && totalSpeakers === 1 ? (
              <Text style={{ fontSize: 12, color: "#fca5a5", textAlign: "center" }}>
                {camError}
              </Text>
            ) : null}
          </View>
        )}

        {/* Host corner badge when multi-guest is active */}
        {totalSpeakers > 1 ? (
          <View
            style={{
              position: "absolute",
              bottom: 8,
              left: 8,
              right: 8,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 6,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 999,
                backgroundColor: "rgba(0,0,0,0.72)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.14)",
                paddingHorizontal: 8,
                paddingVertical: 4,
              }}
            >
              <View
                style={{
                  borderRadius: 4,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 5,
                  paddingVertical: 1,
                }}
              >
                <Text style={{ fontSize: 9, fontWeight: "900", color: "#000" }}>
                  HOST
                </Text>
              </View>
              <Text
                numberOfLines={1}
                style={{ fontSize: 11, fontWeight: "800", color: "#fff", maxWidth: 120 }}
              >
                @{host.username}
              </Text>
            </View>

            {!hostMicOn ? (
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: "#ef4444",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MicOff size={12} color="#fff" />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const renderGuestTile = (guest: LiveStreamGuest, index: number, compact: boolean) => {
    const slotLabel = SLOT_LABELS[index] ?? `Guest ${index + 2}`;
    return (
      <View
        key={guest.id}
        style={{
          flex: 1,
          minHeight: compact ? 132 : 180,
          backgroundColor: "#0e0e10",
          borderRadius: 14,
          borderWidth: 1.4,
          borderColor: guest.is_muted ? "#262523" : "rgba(250,130,49,0.55)",
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        {/* Host quick-actions: Mute / Remove */}
        {isHost && isActive ? (
          <View
            style={{
              position: "absolute",
              top: 8,
              right: 8,
              zIndex: 5,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Pressable
              accessibilityLabel={guest.is_muted ? `Unmute ${guest.profile.username}` : `Mute ${guest.profile.username}`}
              onPress={() => onToggleGuestMute(guest)}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: guest.is_muted ? "#ef4444" : "rgba(0,0,0,0.78)",
                borderWidth: 1,
                borderColor: guest.is_muted ? "#f87171" : "rgba(255,255,255,0.22)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {guest.is_muted ? (
                <MicOff size={13} color="#fff" />
              ) : (
                <Mic size={13} color="#fff" />
              )}
            </Pressable>

            <Pressable
              accessibilityLabel={`Remove ${guest.profile.username}`}
              onPress={() => onRemoveGuest(guest)}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: "rgba(0,0,0,0.78)",
                borderWidth: 1,
                borderColor: "rgba(239,68,68,0.65)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <UserMinus size={13} color="#fca5a5" />
            </Pressable>
          </View>
        ) : null}

        {/* Guest avatar + status */}
        <View style={{ alignItems: "center", gap: compact ? 6 : 8, padding: 12 }}>
          <View
            style={{
              borderRadius: 999,
              padding: 3,
              borderWidth: 2,
              borderColor: guest.is_muted ? "#2e2c2a" : "#22c55e",
            }}
          >
            <Avatar
              sizePx={compact ? 46 : 62}
              src={guest.profile.avatar_url}
              fallback={guest.profile.display_name}
            />
          </View>
          <Text
            numberOfLines={1}
            style={{ fontSize: compact ? 12 : 14, fontWeight: "800", color: "#f5f0e6" }}
          >
            {guest.profile.display_name}
          </Text>
          <Text style={{ fontSize: 10.5, fontWeight: "700", color: guest.is_muted ? "#9e9890" : "#4ade80" }}>
            {guest.is_muted ? "Muted by host" : `${slotLabel} · Live`}
          </Text>
        </View>

        {/* Bottom guest badge */}
        <View
          style={{
            position: "absolute",
            bottom: 8,
            left: 8,
            right: 8,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              backgroundColor: "rgba(0,0,0,0.72)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}
          >
            <Text style={{ fontSize: 9, fontWeight: "900", color: "#c8a34b" }}>
              GUEST
            </Text>
            <Text
              numberOfLines={1}
              style={{ fontSize: 11, fontWeight: "700", color: "#fff", maxWidth: 110 }}
            >
              @{guest.profile.username}
            </Text>
          </View>

          {guest.is_muted ? (
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: "#ef4444",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MicOff size={12} color="#fff" />
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  // Solo stage (0 guests)
  if (totalSpeakers === 1) {
    return (
      <View style={{ flex: 1, width: "100%", height: "100%" }}>
        {renderHostTile(!isDesktop)}
      </View>
    );
  }

  // 2 speakers: side-by-side on desktop, stacked vertically on phone
  if (totalSpeakers === 2) {
    return (
      <View
        style={{
          flex: 1,
          width: "100%",
          height: "100%",
          padding: isDesktop ? 12 : 8,
          gap: 8,
          flexDirection: isDesktop ? "row" : "column",
        }}
      >
        {renderHostTile(!isDesktop)}
        {renderGuestTile(guests[0], 0, !isDesktop)}
      </View>
    );
  }

  // 3 speakers: Host + Guest B on top row, Guest C (plus optional Add slot for host) on bottom row
  if (totalSpeakers === 3) {
    return (
      <View
        style={{
          flex: 1,
          width: "100%",
          height: "100%",
          padding: isDesktop ? 12 : 8,
          gap: 8,
        }}
      >
        <View style={{ flex: 1, flexDirection: "row", gap: 8 }}>
          {renderHostTile(true)}
          {renderGuestTile(guests[0], 0, true)}
        </View>
        <View style={{ flex: 1, flexDirection: "row", gap: 8 }}>
          {renderGuestTile(guests[1], 1, true)}
          {isHost && isActive ? (
            <Pressable
              onPress={onOpenGuestsModal}
              style={{
                flex: 1,
                minHeight: 132,
                borderRadius: 14,
                borderWidth: 1.4,
                borderStyle: "dashed",
                borderColor: "#3f3b36",
                backgroundColor: "#0a0a0c",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 22, fontWeight: "700", color: "#fa8231" }}>+</Text>
              <Text style={{ fontSize: 12, fontWeight: "800", color: "#f5f0e6" }}>
                Add User D
              </Text>
              <Text style={{ fontSize: 10.5, color: "#78736c" }}>1 slot left</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  // 4 speakers: full 2x2 grid (Host, User B, User C, User D)
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        height: "100%",
        padding: isDesktop ? 12 : 8,
        gap: 8,
      }}
    >
      <View style={{ flex: 1, flexDirection: "row", gap: 8 }}>
        {renderHostTile(true)}
        {renderGuestTile(guests[0], 0, true)}
      </View>
      <View style={{ flex: 1, flexDirection: "row", gap: 8 }}>
        {renderGuestTile(guests[1], 1, true)}
        {renderGuestTile(guests[2], 2, true)}
      </View>
    </View>
  );
}
