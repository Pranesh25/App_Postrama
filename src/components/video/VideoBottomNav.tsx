import React, { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Film, Home, Plus, Settings, X, Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

export type VideoNavTab = "home" | "reels" | "settings";

interface VideoBottomNavProps {
  active: VideoNavTab;
}

/**
 * Special floating bottom navigation bar exclusively for /video pages:
 * 1. Home (/video)
 * 2. Reels (/video/reels)
 * 3. + Upload modal (1. Upload video, 2. Upload shorts/reels)
 * 4. Channel Settings (/video/settings)
 */
export function VideoBottomNav({ active }: VideoBottomNavProps) {
  const insets = useSafeAreaInsets();
  const [uploadOpen, setUploadOpen] = useState(false);

  const navItem = (
    tab: VideoNavTab,
    label: string,
    route: "/video" | "/video/reels" | "/video/settings",
    Icon: React.ComponentType<{ color: string; size: number; strokeWidth?: number }>,
    doodled = false
  ) => {
    const isActive = active === tab;
    return (
      <Pressable
        onPress={() => {
          if (!isActive) router.replace(route);
        }}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={label}
        style={({ pressed }) => [
          {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
            height: 58,
          },
          pressed && { opacity: 0.75 },
        ]}
      >
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: isActive ? "rgba(250,130,49,0.18)" : "transparent",
            position: "relative",
          }}
        >
          {doodled && isActive ? (
            <Svg
              viewBox="0 0 36 36"
              width={34}
              height={34}
              style={{ position: "absolute", top: 0, left: 0 }}
              pointerEvents="none"
            >
              <Circle
                cx={18}
                cy={18}
                r={16}
                fill="none"
                stroke="#fa8231"
                strokeWidth={1.6}
                strokeDasharray="5 3"
              />
            </Svg>
          ) : null}
          <Icon
            size={20}
            color={isActive ? "#fa8231" : "#9e9890"}
            strokeWidth={isActive ? 2.4 : 1.9}
          />
        </View>
        <Text
          style={{
            fontSize: 10.5,
            fontWeight: isActive ? "800" : "600",
            color: isActive ? "#fa8231" : "#9e9890",
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <>
      <View
        style={{
          width: "100%",
          alignItems: "center",
          paddingHorizontal: 14,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 10),
          backgroundColor: "#000000",
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 540,
            height: 64,
            borderRadius: 24,
            backgroundColor: "#161618",
            borderWidth: 1.2,
            borderColor: "#2c2c30",
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 6,
          }}
        >
          {navItem("home", "Home", "/video", Home)}
          {navItem("reels", "Reels", "/video/reels", Zap)}

          {/* Center + Upload Trigger */}
          <Pressable
            onPress={() => setUploadOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Upload video or short"
            style={({ pressed }) => [
              {
                width: 52,
                height: 52,
                marginHorizontal: 6,
                marginTop: -18,
                borderRadius: 26,
                backgroundColor: "#fa8231",
                borderWidth: 3,
                borderColor: "#000000",
                alignItems: "center",
                justifyContent: "center",
                shadowColor: "#c8a34b",
                shadowOffset: { width: 2, height: 2 },
                shadowOpacity: 0.7,
                shadowRadius: 0,
              },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Plus size={25} color="#ffffff" strokeWidth={2.8} />
          </Pressable>

          {navItem("settings", "Channel", "/video/settings", Settings, true)}
        </View>
      </View>

      {/* Upload Choice Sheet */}
      <Modal
        visible={uploadOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setUploadOpen(false)}
      >
        <Pressable
          onPress={() => setUploadOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.78)",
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
                Create
              </Text>
              <Pressable onPress={() => setUploadOpen(false)} hitSlop={8}>
                <X size={18} color="#9e9890" />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                setUploadOpen(false);
                router.push({ pathname: "/video/upload", params: { kind: "video" } });
              }}
              style={({ pressed }) => [
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  borderRadius: 14,
                  backgroundColor: "#0a0a0b",
                  borderWidth: 1.2,
                  borderColor: "rgba(250,130,49,0.45)",
                  padding: 14,
                },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Film size={20} color="#fa8231" />
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#f5f0e6" }}>
                Upload video
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setUploadOpen(false);
                router.push({ pathname: "/video/upload", params: { kind: "reel" } });
              }}
              style={({ pressed }) => [
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  borderRadius: 14,
                  backgroundColor: "#0a0a0b",
                  borderWidth: 1.2,
                  borderColor: "rgba(200,163,75,0.45)",
                  padding: 14,
                },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Zap size={20} color="#c8a34b" fill="#c8a34b" />
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#f5f0e6" }}>
                Upload shorts / reel
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
