import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  Check,
  Copy,
  Instagram,
  MessageCircle,
  Repeat2,
  Search,
  Send,
  Share2,
  Users,
  X,
} from "lucide-react-native";
import Svg, { Path } from "react-native-svg";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import {
  listMessageableUsers,
  sendDirectMessage,
  startConversationWithUser,
} from "@/lib/data/messagingRepository";
import { createPost } from "@/lib/data/postRepository";
import type { PublicProfile } from "@/lib/data/types";
import { triggerHaptic } from "@/lib/utils/haptics";
import { useAuth } from "@/providers/AuthProvider";

type ShareVideoModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  url: string;
  heading?: string;
};

/**
 * Universal OLED black Share sheet for Posts, Videos, and Reels:
 * - Share on Feed
 * - Send directly to any user via Personal DM
 * - Share into any Community
 * - WhatsApp, X, Instagram, and Copy link
 */
export function ShareVideoModal({
  visible,
  onClose,
  title,
  url,
  heading = "Share",
}: ShareVideoModalProps) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id ?? "";

  const [tab, setTab] = useState<"share" | "dm" | "community">("share");
  const [userSearch, setUserSearch] = useState("");
  const [sentUserIds, setSentUserIds] = useState<Record<string, boolean>>({});
  const [sendingUserId, setSendingUserId] = useState<string | null>(null);
  const [postedCommIds, setPostedCommIds] = useState<Record<string, boolean>>({});
  const [postingCommId, setPostingCommId] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [igNote, setIgNote] = useState(false);
  const [sharingFeed, setSharingFeed] = useState(false);
  const [sharedToFeed, setSharedToFeed] = useState(false);

  const shareText = title ? `${title}\n${url}` : url;

  const { data: allPeople = [], isLoading: loadingPeople } = useQuery({
    queryKey: ["share-dm-users", currentUserId],
    queryFn: () => listMessageableUsers(currentUserId),
    enabled: Boolean(visible && tab === "dm" && currentUserId),
  });

  const q = userSearch.trim().replace(/^@/, "").toLowerCase();
  const people = q
    ? allPeople.filter(
        (p) =>
          p.username.toLowerCase().includes(q) ||
          p.display_name.toLowerCase().includes(q)
      )
    : allPeople;

  const { data: communities = [], isLoading: loadingComms } = useQuery({
    queryKey: ["share-communities"],
    queryFn: async () => {
      if (!supabase) return [];
      const { data } = await supabase
        .from("communities")
        .select("id, name, avatar_url")
        .order("created_at", { ascending: false })
        .limit(30);
      return data ?? [];
    },
    enabled: Boolean(visible && tab === "community"),
  });

  const requireAuth = () => {
    if (!isAuthenticated || !currentUserId) {
      onClose();
      router.push("/auth");
      return false;
    }
    return true;
  };

  const handleShareOnFeed = async () => {
    if (!requireAuth()) return;
    setSharingFeed(true);
    try {
      await createPost({
        userId: currentUserId,
        title: null,
        content: shareText,
      });
      triggerHaptic("success");
      setSharedToFeed(true);
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
      setTimeout(() => {
        setSharedToFeed(false);
        onClose();
      }, 1000);
    } finally {
      setSharingFeed(false);
    }
  };

  const handleSendToDm = async (target: PublicProfile) => {
    if (!requireAuth()) return;
    setSendingUserId(target.id);
    try {
      const conv = await startConversationWithUser(currentUserId, target);
      await sendDirectMessage({
        conversationId: conv.id,
        senderId: currentUserId,
        content: shareText,
      });
      triggerHaptic("success");
      setSentUserIds((prev) => ({ ...prev, [target.id]: true }));
      await queryClient.invalidateQueries({ queryKey: ["conversations", currentUserId] });
    } finally {
      setSendingUserId(null);
    }
  };

  const handleShareToCommunity = async (communityId: string) => {
    if (!requireAuth()) return;
    setPostingCommId(communityId);
    try {
      await createPost({
        userId: currentUserId,
        title: null,
        content: shareText,
        communityId,
      });
      triggerHaptic("success");
      setPostedCommIds((prev) => ({ ...prev, [communityId]: true }));
      await queryClient.invalidateQueries({ queryKey: ["community-posts", communityId] });
    } finally {
      setPostingCommId(null);
    }
  };

  const copyToClipboard = async () => {
    try {
      if (
        Platform.OS === "web" &&
        typeof navigator !== "undefined" &&
        navigator.clipboard?.writeText
      ) {
        await navigator.clipboard.writeText(url);
      } else if (Platform.OS === "web" && typeof document !== "undefined") {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } else {
        await Share.share({ message: url, url });
      }
      triggerHaptic("light");
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const openExternal = (targetUrl: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    } else {
      void Linking.openURL(targetUrl).catch(() => {});
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.74)",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{ width: "100%", maxWidth: 400, position: "relative" }}
        >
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
              padding: 18,
              gap: 14,
              maxHeight: 540,
            }}
          >
            {/* Header */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Share2 size={17} color="#fa8231" />
                <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                  {heading}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: "#262523",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={15} color="#f5f0e6" />
              </Pressable>
            </View>

            {/* Share destination tabs */}
            <View style={{ flexDirection: "row", gap: 6 }}>
              {(
                [
                  { id: "share", label: "Quick" },
                  { id: "dm", label: "Send DM" },
                  { id: "community", label: "Community" },
                ] as const
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      if ((t.id === "dm" || t.id === "community") && !requireAuth()) return;
                      setTab(t.id);
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 999,
                      alignItems: "center",
                      backgroundColor: active ? "#fa8231" : "#0a0a0b",
                      borderWidth: 1,
                      borderColor: active ? "#fa8231" : "#2e2c2a",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "800",
                        color: active ? "#000000" : "#9e9890",
                      }}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {tab === "share" ? (
              <View style={{ gap: 12 }}>
                <Pressable
                  disabled={sharingFeed || sharedToFeed}
                  onPress={() => void handleShareOnFeed()}
                  style={({ pressed }) => [
                    {
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      borderRadius: 14,
                      backgroundColor: sharedToFeed ? "#10b981" : "#fa8231",
                      paddingVertical: 11,
                      paddingHorizontal: 14,
                    },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  {sharedToFeed ? (
                    <Check size={15} color="#000000" strokeWidth={2.8} />
                  ) : (
                    <Repeat2 size={16} color="#000000" strokeWidth={2.4} />
                  )}
                  <Text style={{ fontSize: 13, fontWeight: "900", color: "#000000" }}>
                    {sharedToFeed
                      ? "Shared to Feed!"
                      : sharingFeed
                      ? "Sharing..."
                      : "Share on Feed"}
                  </Text>
                </Pressable>

                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Pressable
                    onPress={() => {
                      openExternal(`https://wa.me/?text=${encodeURIComponent(shareText)}`);
                      onClose();
                    }}
                    style={{
                      flex: 1,
                      borderRadius: 16,
                      borderWidth: 1.2,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#0a0a0b",
                      paddingVertical: 12,
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <MessageCircle size={19} color="#25D366" />
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#f5f0e6" }}>
                      WhatsApp
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      openExternal(
                        `https://twitter.com/intent/tweet?text=${encodeURIComponent(
                          title || "Check this out on Postrama"
                        )}&url=${encodeURIComponent(url)}`
                      );
                      onClose();
                    }}
                    style={{
                      flex: 1,
                      borderRadius: 16,
                      borderWidth: 1.2,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#0a0a0b",
                      paddingVertical: 12,
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <Svg width={17} height={17} viewBox="0 0 24 24">
                      <Path
                        d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
                        fill="#ffffff"
                      />
                    </Svg>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#f5f0e6" }}>X</Text>
                  </Pressable>

                  <Pressable
                    onPress={async () => {
                      await copyToClipboard();
                      setIgNote(true);
                      setTimeout(() => setIgNote(false), 3000);
                      openExternal("https://www.instagram.com/");
                    }}
                    style={{
                      flex: 1,
                      borderRadius: 16,
                      borderWidth: 1.2,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#0a0a0b",
                      paddingVertical: 12,
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <Instagram size={19} color="#E1306C" />
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#f5f0e6" }}>
                      Instagram
                    </Text>
                  </Pressable>
                </View>

                {igNote ? (
                  <Text style={{ fontSize: 11.5, fontWeight: "600", color: "#6ee7b7", textAlign: "center" }}>
                    Link copied — paste it into Instagram!
                  </Text>
                ) : null}

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    borderRadius: 14,
                    borderWidth: 1.2,
                    borderColor: copied ? "#10b981" : "#2e2c2a",
                    backgroundColor: "#0a0a0b",
                    paddingLeft: 12,
                    paddingRight: 6,
                    paddingVertical: 6,
                  }}
                >
                  <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, color: "#9e9890" }}>
                    {url}
                  </Text>
                  <Pressable
                    onPress={() => void copyToClipboard()}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      borderRadius: 10,
                      backgroundColor: copied ? "#10b981" : "#fa8231",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                    }}
                  >
                    {copied ? <Check size={13} color="#fff" /> : <Copy size={13} color="#fff" />}
                    <Text style={{ fontSize: 12, fontWeight: "800", color: "#fff" }}>
                      {copied ? "Copied!" : "Copy"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : tab === "dm" ? (
              <View style={{ gap: 10, maxHeight: 300 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    borderRadius: 999,
                    backgroundColor: "#0a0a0b",
                    borderWidth: 1,
                    borderColor: "#2e2c2a",
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                  }}
                >
                  <Search size={14} color="#78736c" />
                  <TextInput
                    value={userSearch}
                    onChangeText={setUserSearch}
                    placeholder="Search people by @username..."
                    placeholderTextColor="#6e6a64"
                    style={{ flex: 1, fontSize: 15, color: "#f5f0e6", paddingVertical: 0 }}
                  />
                </View>
                <ScrollView contentContainerStyle={{ gap: 8 }}>
                  {loadingPeople ? (
                    <ActivityIndicator color="#fa8231" style={{ paddingVertical: 20 }} />
                  ) : people.length === 0 ? (
                    <Text style={{ fontSize: 12.5, color: "#9e9890", textAlign: "center", paddingVertical: 16 }}>
                      No matching users found.
                    </Text>
                  ) : (
                    people.map((p) => {
                      const sent = Boolean(sentUserIds[p.id]);
                      const busy = sendingUserId === p.id;
                      return (
                        <View
                          key={p.id}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            backgroundColor: "#0a0a0b",
                            borderWidth: 1,
                            borderColor: "#242321",
                            borderRadius: 12,
                            paddingHorizontal: 10,
                            paddingVertical: 8,
                            gap: 10,
                          }}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                            <Avatar sizePx={32} src={p.avatar_url} fallback={p.display_name} />
                            <View style={{ flex: 1 }}>
                              <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "800", color: "#f5f0e6" }}>
                                {p.display_name}
                              </Text>
                              <Text style={{ fontSize: 11, color: "#9e9890" }}>@{p.username}</Text>
                            </View>
                          </View>
                          <Pressable
                            disabled={sent || busy}
                            onPress={() => void handleSendToDm(p)}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 4,
                              borderRadius: 999,
                              backgroundColor: sent ? "#10b981" : "#fa8231",
                              paddingHorizontal: 12,
                              paddingVertical: 6,
                            }}
                          >
                            {sent ? <Check size={12} color="#000" /> : <Send size={12} color="#000" />}
                            <Text style={{ fontSize: 11.5, fontWeight: "900", color: "#000" }}>
                              {sent ? "Sent" : busy ? "..." : "Send"}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 8 }}>
                {loadingComms ? (
                  <ActivityIndicator color="#fa8231" style={{ paddingVertical: 20 }} />
                ) : communities.length === 0 ? (
                  <Text style={{ fontSize: 12.5, color: "#9e9890", textAlign: "center", paddingVertical: 16 }}>
                    No communities yet.
                  </Text>
                ) : (
                  communities.map((comm) => {
                    const posted = Boolean(postedCommIds[comm.id]);
                    const busy = postingCommId === comm.id;
                    return (
                      <View
                        key={comm.id}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          backgroundColor: "#0a0a0b",
                          borderWidth: 1,
                          borderColor: "#242321",
                          borderRadius: 12,
                          paddingHorizontal: 10,
                          paddingVertical: 8,
                          gap: 10,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                          <View
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 10,
                              backgroundColor: "#1b1917",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Users size={15} color="#fa8231" />
                          </View>
                          <Text numberOfLines={1} style={{ flex: 1, fontSize: 13, fontWeight: "800", color: "#f5f0e6" }}>
                            {comm.name}
                          </Text>
                        </View>
                        <Pressable
                          disabled={posted || busy}
                          onPress={() => void handleShareToCommunity(comm.id)}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                            borderRadius: 999,
                            backgroundColor: posted ? "#10b981" : "#fa8231",
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                          }}
                        >
                          {posted ? <Check size={12} color="#000" /> : <Send size={12} color="#000" />}
                          <Text style={{ fontSize: 11.5, fontWeight: "900", color: "#000" }}>
                            {posted ? "Posted" : busy ? "..." : "Post"}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
