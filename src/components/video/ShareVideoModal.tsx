import React, { useState } from "react";
import { Linking, Modal, Platform, Pressable, Share, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Check, Copy, Instagram, MessageCircle, Repeat2, Share2, X } from "lucide-react-native";
import Svg, { Path } from "react-native-svg";
import { createPost } from "@/lib/data/postRepository";
import { useAuth } from "@/providers/AuthProvider";

type ShareVideoModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  url: string;
};

/**
 * Clean OLED black Share sheet for videos & clips:
 * - WhatsApp
 * - X (Twitter)
 * - Instagram (copies link + opens Instagram with confirmation)
 * - Copy video link (instant clipboard copy with green feedback)
 */
export function ShareVideoModal({
  visible,
  onClose,
  title,
  url,
}: ShareVideoModalProps) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [copied, setCopied] = useState(false);
  const [igNote, setIgNote] = useState(false);
  const [sharingFeed, setSharingFeed] = useState(false);
  const [sharedToFeed, setSharedToFeed] = useState(false);

  const shareText = title ? `${title} — ${url}` : url;

  const handleShareOnFeed = async () => {
    if (!isAuthenticated || !user?.id) {
      onClose();
      router.push("/auth");
      return;
    }
    setSharingFeed(true);
    try {
      await createPost({
        userId: user.id,
        title: null,
        content: title ? `${title}\n${url}` : url,
      });
      setSharedToFeed(true);
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
      setTimeout(() => {
        setSharedToFeed(false);
        onClose();
      }, 1100);
    } finally {
      setSharingFeed(false);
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

  const handleWhatsApp = () => {
    openExternal(`https://wa.me/?text=${encodeURIComponent(shareText)}`);
    onClose();
  };

  const handleX = () => {
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      title || "Check out this video on Postrama"
    )}&url=${encodeURIComponent(url)}`;
    openExternal(tweetUrl);
    onClose();
  };

  const handleInstagram = async () => {
    await copyToClipboard();
    setIgNote(true);
    setTimeout(() => setIgNote(false), 3200);
    openExternal("https://www.instagram.com/");
  };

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
          backgroundColor: "rgba(0,0,0,0.72)",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{ width: "100%", maxWidth: 380, position: "relative" }}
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
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Share2 size={17} color="#fa8231" />
                <Text style={{ fontSize: 16, fontWeight: "900", color: "#f5f0e6" }}>
                  Share video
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

            {/* Share on Postrama Feed */}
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

            {/* Social Options Grid */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
              <Pressable
                onPress={handleWhatsApp}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    borderRadius: 16,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0a0a0b",
                    paddingVertical: 14,
                    alignItems: "center",
                    gap: 6,
                  },
                  pressed && { opacity: 0.78 },
                ]}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: "rgba(37,211,102,0.16)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <MessageCircle size={19} color="#25D366" />
                </View>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#f5f0e6" }}>
                  WhatsApp
                </Text>
              </Pressable>

              <Pressable
                onPress={handleX}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    borderRadius: 16,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0a0a0b",
                    paddingVertical: 14,
                    alignItems: "center",
                    gap: 6,
                  },
                  pressed && { opacity: 0.78 },
                ]}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: "rgba(255,255,255,0.12)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Svg width={17} height={17} viewBox="0 0 24 24">
                    <Path
                      d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
                      fill="#ffffff"
                    />
                  </Svg>
                </View>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#f5f0e6" }}>
                  X
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleInstagram()}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    borderRadius: 16,
                    borderWidth: 1.2,
                    borderColor: "#2e2c2a",
                    backgroundColor: "#0a0a0b",
                    paddingVertical: 14,
                    alignItems: "center",
                    gap: 6,
                  },
                  pressed && { opacity: 0.78 },
                ]}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: "rgba(225,48,108,0.16)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Instagram size={19} color="#E1306C" />
                </View>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#f5f0e6" }}>
                  Instagram
                </Text>
              </Pressable>
            </View>

            {igNote ? (
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: "600",
                  color: "#6ee7b7",
                  textAlign: "center",
                }}
              >
                Link copied — paste it into Instagram!
              </Text>
            ) : null}

            {/* Copy Video Link Row */}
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
              <Text
                numberOfLines={1}
                style={{ flex: 1, fontSize: 12, color: "#9e9890" }}
              >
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
                {copied ? (
                  <Check size={13} color="#ffffff" strokeWidth={2.8} />
                ) : (
                  <Copy size={13} color="#ffffff" />
                )}
                <Text style={{ fontSize: 12, fontWeight: "800", color: "#ffffff" }}>
                  {copied ? "Copied!" : "Copy"}
                </Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
