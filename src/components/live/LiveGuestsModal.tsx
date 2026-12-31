import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Mic, MicOff, Search, UserMinus, UserPlus, X } from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import {
  MAX_LIVE_GUESTS,
  searchCreatorsForLive,
  type LiveStreamGuest,
} from "@/lib/data/liveRepository";
import type { PublicProfile } from "@/lib/data/types";

interface LiveGuestsModalProps {
  visible: boolean;
  onClose: () => void;
  hostId: string;
  guests: LiveStreamGuest[];
  busyUserId: string | null;
  onAddGuest: (profile: PublicProfile) => void;
  onToggleMute: (guest: LiveStreamGuest) => void;
  onRemoveGuest: (guest: LiveStreamGuest) => void;
}

export function LiveGuestsModal({
  visible,
  onClose,
  hostId,
  guests,
  busyUserId,
  onAddGuest,
  onToggleMute,
  onRemoveGuest,
}: LiveGuestsModalProps) {
  const [search, setSearch] = useState("");
  const isFull = guests.length >= MAX_LIVE_GUESTS;
  const excludeIds = [hostId, ...guests.map((g) => g.user_id)];

  const { data: candidates = [], isLoading } = useQuery({
    queryKey: ["live-guest-search", search, excludeIds.join(",")],
    queryFn: () => searchCreatorsForLive(search, excludeIds),
    enabled: visible,
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.78)",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            width: "100%",
            maxWidth: 460,
            maxHeight: "82%",
            borderRadius: 20,
            backgroundColor: "#0e0e10",
            borderWidth: 1.4,
            borderColor: "#2e2c2a",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 18,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: "#201f1d",
            }}
          >
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 17, fontWeight: "900", color: "#f5f0e6" }}>
                Stage Guests
              </Text>
              <Text style={{ fontSize: 12, color: "#9e9890" }}>
                Add up to {MAX_LIVE_GUESTS} guests ·{" "}
                <Text style={{ color: isFull ? "#ef4444" : "#fa8231", fontWeight: "800" }}>
                  {guests.length}/{MAX_LIVE_GUESTS} on stage
                </Text>
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: "#171719",
                borderWidth: 1,
                borderColor: "#2e2c2a",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color="#f5f0e6" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            {/* Current guests on stage */}
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "800",
                  color: "#c8a34b",
                  letterSpacing: 0.7,
                }}
              >
                ON STAGE ({guests.length}/{MAX_LIVE_GUESTS})
              </Text>

              {guests.length === 0 ? (
                <View
                  style={{
                    borderRadius: 12,
                    borderWidth: 1,
                    borderStyle: "dashed",
                    borderColor: "#2e2c2a",
                    paddingVertical: 14,
                    paddingHorizontal: 12,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 12.5, color: "#78736c" }}>
                    No guests yet. Invite up to 3 people below.
                  </Text>
                </View>
              ) : (
                guests.map((g, i) => (
                  <View
                    key={g.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderRadius: 12,
                      backgroundColor: "#151517",
                      borderWidth: 1,
                      borderColor: g.is_muted ? "#262523" : "rgba(250,130,49,0.4)",
                      paddingHorizontal: 12,
                      paddingVertical: 9,
                      gap: 10,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                      <Avatar
                        sizePx={36}
                        src={g.profile.avatar_url}
                        fallback={g.profile.display_name}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}
                        >
                          {g.profile.display_name}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                          @{g.profile.username} · Guest {i + 2}
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Pressable
                        onPress={() => onToggleMute(g)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                          borderRadius: 999,
                          backgroundColor: g.is_muted ? "#ef4444" : "#222120",
                          borderWidth: 1,
                          borderColor: g.is_muted ? "#f87171" : "#3a3733",
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                        }}
                      >
                        {g.is_muted ? (
                          <MicOff size={12} color="#fff" />
                        ) : (
                          <Mic size={12} color="#fff" />
                        )}
                        <Text style={{ fontSize: 11, fontWeight: "800", color: "#fff" }}>
                          {g.is_muted ? "Muted" : "Mute"}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => onRemoveGuest(g)}
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          backgroundColor: "rgba(239,68,68,0.16)",
                          borderWidth: 1,
                          borderColor: "rgba(239,68,68,0.5)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <UserMinus size={13} color="#fca5a5" />
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Search & Add Creators */}
            <View style={{ gap: 10 }}>
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "800",
                  color: "#c8a34b",
                  letterSpacing: 0.7,
                }}
              >
                INVITE CREATORS
              </Text>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 999,
                  backgroundColor: "#161618",
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <Search size={15} color="#78736c" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search by name or @handle..."
                  placeholderTextColor="#6e6a64"
                  style={{
                    flex: 1,
                    fontSize: 16,
                    color: "#f5f0e6",
                    paddingVertical: 0,
                  }}
                />
              </View>

              {isLoading ? (
                <ActivityIndicator color="#fa8231" style={{ paddingVertical: 16 }} />
              ) : candidates.length === 0 ? (
                <Text
                  style={{
                    fontSize: 12.5,
                    color: "#78736c",
                    textAlign: "center",
                    paddingVertical: 14,
                  }}
                >
                  No matching creators found.
                </Text>
              ) : (
                candidates.map((person) => {
                  const busy = busyUserId === person.id;
                  return (
                    <View
                      key={person.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderRadius: 12,
                        backgroundColor: "#131315",
                        borderWidth: 1,
                        borderColor: "#242321",
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        gap: 10,
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                        <Avatar
                          sizePx={34}
                          src={person.avatar_url}
                          fallback={person.display_name}
                        />
                        <View style={{ flex: 1 }}>
                          <Text
                            numberOfLines={1}
                            style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}
                          >
                            {person.display_name}
                          </Text>
                          <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                            @{person.username}
                          </Text>
                        </View>
                      </View>

                      <Pressable
                        disabled={isFull || busy}
                        onPress={() => onAddGuest(person)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          borderRadius: 999,
                          backgroundColor: isFull ? "#232220" : "#fa8231",
                          opacity: isFull ? 0.55 : 1,
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                        }}
                      >
                        <UserPlus size={12} color={isFull ? "#9e9890" : "#000"} />
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: "900",
                            color: isFull ? "#9e9890" : "#000",
                          }}
                        >
                          {busy ? "..." : isFull ? "Full" : "Add"}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
