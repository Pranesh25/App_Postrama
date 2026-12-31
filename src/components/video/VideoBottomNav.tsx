import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Clapperboard,
  Film,
  Home,
  Plus,
  Settings,
  X,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

export type VideoNavTab = "home" | "videos" | "clips" | "settings";

const USE_NATIVE_DRIVER = Platform.OS !== "web";
const BAR_HEIGHT = 62;
const CIRCLE_SIZE = 50;
const NOTCH_OVERHANG = 18;
const SIDE_MARGIN = 14;
const CORNER_R = 22;

const NAV_ITEMS = [
  { id: "home", label: "Feed", Icon: Home },
  { id: "videos", label: "Videos", Icon: Film },
  { id: "upload", label: "Upload", Icon: Plus },
  { id: "clips", label: "Clips", Icon: Clapperboard },
  { id: "settings", label: "Channel", Icon: Settings },
] as const;

function buildNotchedTrackPath(trackW: number, centerX: number): string {
  const outer = 48;
  const inner = 29;
  const depth = 39;

  return [
    `M 0 0`,
    `L ${centerX - outer} 0`,
    `C ${centerX - inner} 0, ${centerX - inner} ${depth}, ${centerX} ${depth}`,
    `C ${centerX + inner} ${depth}, ${centerX + inner} 0, ${centerX + outer} 0`,
    `L ${trackW} 0`,
    `L ${trackW} ${BAR_HEIGHT}`,
    `L 0 ${BAR_HEIGHT}`,
    `Z`,
  ].join(" ");
}

interface VideoBottomNavProps {
  active: Exclude<VideoNavTab, "home">;
}

/**
 * Curved U-notch bottom navigation bar matching Postrama's exact AnimatedTabBar style.
 * Order: Home (Feed /) | Videos (/video) | + Upload | Clips (/video/reels) | Channel (/video/settings)
 */
export function VideoBottomNav({ active }: VideoBottomNavProps) {
  const safeInsets = useSafeAreaInsets();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [barWidth, setBarWidth] = useState(
    Math.min(Math.max(Dimensions.get("window").width - SIDE_MARGIN * 2, 280), 680)
  );

  const activeIdx = useMemo(() => {
    if (active === "videos") return 1;
    if (active === "clips") return 3;
    return 4; // settings / channel
  }, [active]);

  const animIndex = useRef(new Animated.Value(activeIdx)).current;
  const popScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(animIndex, {
      toValue: activeIdx,
      stiffness: 220,
      damping: 22,
      mass: 0.9,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();

    popScale.setValue(0.86);
    Animated.spring(popScale, {
      toValue: 1,
      stiffness: 280,
      damping: 16,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [activeIdx, animIndex, popScale]);

  const count = NAV_ITEMS.length;
  const innerPad = 12;
  const usableW = Math.max(100, barWidth - innerPad * 2);
  const tabW = usableW / count;
  const firstCenter = innerPad + tabW / 2;
  const lastCenter = innerPad + tabW * (count - 0.5);

  const trackW = Math.round(barWidth) * 3;
  const trackNotchCenter = trackW / 2;
  const trackPath = useMemo(
    () => buildNotchedTrackPath(trackW, trackNotchCenter),
    [trackW, trackNotchCenter]
  );

  const notchTranslateX = animIndex.interpolate({
    inputRange: [0, count - 1],
    outputRange: [firstCenter - trackNotchCenter, lastCenter - trackNotchCenter],
  });

  const circleTranslateX = animIndex.interpolate({
    inputRange: [0, count - 1],
    outputRange: [firstCenter - CIRCLE_SIZE / 2, lastCenter - CIRCLE_SIZE / 2],
  });

  const ActiveIcon = NAV_ITEMS[activeIdx]?.Icon ?? Film;

  const handlePress = (id: (typeof NAV_ITEMS)[number]["id"]) => {
    if (id === "home") {
      router.replace("/");
    } else if (id === "videos") {
      if (active !== "videos") router.replace("/video" as never);
    } else if (id === "upload") {
      setUploadOpen(true);
    } else if (id === "clips") {
      if (active !== "clips") router.replace("/video/reels" as never);
    } else if (id === "settings") {
      if (active !== "settings") router.replace("/video/settings" as never);
    }
  };

  return (
    <>
      <View
        style={[
          styles.outerWrap,
          { paddingBottom: Math.max(safeInsets.bottom, 10) },
        ]}
        pointerEvents="box-none"
      >
        <View
          style={[styles.barShell, { width: "100%", maxWidth: 680 }]}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 100 && Math.abs(w - barWidth) > 1) {
              setBarWidth(w);
            }
          }}
        >
          {/* Clipped rounded black bar carrying the sliding SVG notch */}
          <View style={styles.barClip}>
            <Animated.View
              style={[
                styles.svgTrackWrap,
                {
                  width: trackW,
                  transform: [{ translateX: notchTranslateX }],
                },
              ]}
            >
              <Svg width={trackW} height={BAR_HEIGHT}>
                <Path
                  d={trackPath}
                  fill="#161618"
                  stroke="#2c2c30"
                  strokeWidth={1}
                />
              </Svg>
            </Animated.View>
          </View>

          {/* Floating orange active circle */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.floatingCircle,
              {
                transform: [
                  { translateX: circleTranslateX },
                  { scale: popScale },
                ],
              },
            ]}
          >
            <ActiveIcon color="#ffffff" size={22} strokeWidth={2.2} />
          </Animated.View>

          {/* Interactive tab hit targets */}
          <View style={[styles.buttonsRow, { paddingHorizontal: innerPad }]}>
            {NAV_ITEMS.map((item, idx) => {
              const isFocused = idx === activeIdx;
              const Icon = item.Icon;
              const isUpload = item.id === "upload";
              return (
                <Pressable
                  key={item.id}
                  onPress={() => handlePress(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  style={styles.tabButton}
                >
                  {!isFocused ? (
                    <Icon
                      color={isUpload ? "#fa8231" : "#b5b5bb"}
                      size={isUpload ? 24 : 21}
                      strokeWidth={isUpload ? 2.6 : 1.8}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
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
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create</Text>
              <Pressable onPress={() => setUploadOpen(false)} hitSlop={8}>
                <X size={18} color="#9e9890" />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                setUploadOpen(false);
                router.push({
                  pathname: "/video/upload" as never,
                  params: { kind: "video" },
                } as never);
              }}
              style={({ pressed }) => [
                styles.choiceRow,
                { borderColor: "rgba(250,130,49,0.45)" },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Film size={20} color="#fa8231" />
              <Text style={styles.choiceText}>Upload video</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setUploadOpen(false);
                router.push({
                  pathname: "/video/upload" as never,
                  params: { kind: "clip" },
                } as never);
              }}
              style={({ pressed }) => [
                styles.choiceRow,
                { borderColor: "rgba(200,163,75,0.45)" },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Clapperboard size={20} color="#c8a34b" />
              <Text style={styles.choiceText}>Upload clip</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    width: "100%",
    alignItems: "center",
    paddingHorizontal: SIDE_MARGIN,
    paddingTop: 4,
    backgroundColor: "#000000",
  },
  barShell: {
    height: BAR_HEIGHT + NOTCH_OVERHANG,
    justifyContent: "flex-end",
  },
  barClip: {
    height: BAR_HEIGHT,
    width: "100%",
    overflow: "hidden",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: CORNER_R,
    borderBottomRightRadius: CORNER_R,
    backgroundColor: "transparent",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 12,
  },
  svgTrackWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    height: BAR_HEIGHT,
  },
  floatingCircle: {
    position: "absolute",
    top: 0,
    left: 0,
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    backgroundColor: "#fa8231",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#fa8231",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 14,
  },
  buttonsRow: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
  },
  tabButton: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    justifyContent: "flex-end",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 22,
    borderWidth: 1.4,
    borderColor: "#2e2c2a",
    backgroundColor: "#131315",
    padding: 16,
    gap: 10,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#f5f0e6",
  },
  choiceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    backgroundColor: "#0a0a0b",
    borderWidth: 1.2,
    padding: 14,
  },
  choiceText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#f5f0e6",
  },
});
