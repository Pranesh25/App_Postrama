import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import {
  DoodleChats,
  DoodleHome,
  DoodleProfile,
  DoodleSearch,
  DoodleSpaces,
} from "@/components/ui/DoodleIcons";
import { triggerHaptic } from "@/lib/utils/haptics";

const USE_NATIVE_DRIVER = Platform.OS !== "web";
const HIDDEN_ROUTES = new Set(["settings"]);
const ROUTE_ALIASES: Record<string, string> = { settings: "profile" };
const BAR_HEIGHT = 62;
const CIRCLE_SIZE = 50;
const NOTCH_OVERHANG = 18;
const SIDE_MARGIN = 14;
const CORNER_R = 22;

const ICON_MAP: Record<
  string,
  React.ComponentType<{ color?: string; size?: number; strokeWidth?: number }>
> = {
  index: DoodleHome,
  search: DoodleSearch,
  communities: DoodleSpaces,
  messages: DoodleChats,
  profile: DoodleProfile,
};

const LABEL_MAP: Record<string, { full: string; initial: string }> = {
  index: { full: "Home", initial: "H" },
  search: { full: "Search", initial: "S" },
  communities: { full: "Community", initial: "C" },
  messages: { full: "Chat", initial: "C" },
  profile: { full: "Profile", initial: "P" },
};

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

/**
 * Approved Option B Bottom Navigation Bar:
 * - Signature curved-notch OLED bar
 * - Pure black active circle + white Brush Ink / Mono-line doodle icon
 * - Orbiting doodled orange dashed ring + subtle warm aura
 * - Haptic buzz on every tab press
 */
export function AnimatedTabBar({
  state,
  emitter,
  navigateToTab,
  insets: tabInsets,
}: {
  state: { index: number; routes: { key: string; name: string }[] };
  emitter?: {
    emit: (options: {
      type: "tabPress";
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
  insets?: { bottom: number };
}) {
  const safeInsets = useSafeAreaInsets();
  const bottomInset = tabInsets?.bottom ?? safeInsets.bottom;
  const [barWidth, setBarWidth] = useState(
    Math.min(Math.max(Dimensions.get("window").width - SIDE_MARGIN * 2, 280), 680)
  );

  const visibleRoutes = useMemo(
    () => state.routes.filter((r) => !HIDDEN_ROUTES.has(r.name)),
    [state.routes]
  );

  const activeRouteName = state.routes[state.index]?.name;
  const effectiveRouteName = ROUTE_ALIASES[activeRouteName ?? ""] ?? activeRouteName;
  const activeVisibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.name === effectiveRouteName)
  );

  const animIndex = useRef(new Animated.Value(activeVisibleIndex)).current;
  const popScale = useRef(new Animated.Value(1)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 14000,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [spinAnim]);

  useEffect(() => {
    Animated.spring(animIndex, {
      toValue: activeVisibleIndex,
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
  }, [activeVisibleIndex, animIndex, popScale]);

  const count = visibleRoutes.length;
  const innerPad = 14;
  const slotWidth = count > 0 ? (barWidth - innerPad * 2) / count : barWidth;
  const firstCenter = innerPad + slotWidth * 0.5;
  const lastCenter = innerPad + slotWidth * Math.max(count - 0.5, 0.5);

  const trackW = barWidth * 2 + 120;
  const trackNotchCenter = trackW / 2;
  const trackPath = useMemo(
    () => buildNotchedTrackPath(trackW, trackNotchCenter),
    [trackW, trackNotchCenter]
  );

  const notchTranslateX = animIndex.interpolate({
    inputRange: count > 1 ? [0, count - 1] : [0, 1],
    outputRange:
      count > 1
        ? [firstCenter - trackNotchCenter, lastCenter - trackNotchCenter]
        : [firstCenter - trackNotchCenter, firstCenter - trackNotchCenter],
  });

  const circleTranslateX = animIndex.interpolate({
    inputRange: count > 1 ? [0, count - 1] : [0, 1],
    outputRange:
      count > 1
        ? [firstCenter - CIRCLE_SIZE / 2, lastCenter - CIRCLE_SIZE / 2]
        : [firstCenter - CIRCLE_SIZE / 2, firstCenter - CIRCLE_SIZE / 2],
  });

  const ringRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const ActiveIcon = ICON_MAP[visibleRoutes[activeVisibleIndex]?.name] ?? DoodleHome;

  return (
    <View
      style={[
        styles.outerWrap,
        { paddingBottom: Math.max(bottomInset, 10) },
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
        {/* Clipped rounded OLED bar carrying the sliding SVG notch */}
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
                fill="#141416"
                stroke="#2c2c30"
                strokeWidth={1}
              />
            </Svg>
          </Animated.View>
        </View>

        {/* Option B: Pure black active circle + orbiting doodled orange dashes + white Brush/Mono icon */}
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
          <Animated.View
            style={{
              position: "absolute",
              top: -4,
              left: -4,
              width: CIRCLE_SIZE + 8,
              height: CIRCLE_SIZE + 8,
              transform: [{ rotate: ringRotate }],
            }}
          >
            <Svg width={CIRCLE_SIZE + 8} height={CIRCLE_SIZE + 8} viewBox="0 0 60 60">
              <Circle
                cx={30}
                cy={30}
                r={27}
                fill="none"
                stroke="#fa8231"
                strokeWidth={2}
                strokeDasharray="10 5 3 5 7 5"
                strokeLinecap="round"
              />
            </Svg>
          </Animated.View>
          <ActiveIcon color="#f5f0e6" size={27} />
        </Animated.View>

        {/* Interactive tab hit targets with full label (inactive) -> capital initial (active) */}
        <View style={[styles.buttonsRow, { paddingHorizontal: innerPad }]}>
          {visibleRoutes.map((route, idx) => {
            const isFocused = idx === activeVisibleIndex;
            const Icon = ICON_MAP[route.name] ?? DoodleHome;
            const meta = LABEL_MAP[route.name] ?? {
              full: route.name,
              initial: route.name.slice(0, 1).toUpperCase(),
            };

            const onPress = () => {
              const event = emitter?.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              const onAliasSubpage =
                activeRouteName !== effectiveRouteName && route.name === effectiveRouteName;
              if ((!isFocused || onAliasSubpage) && !event?.defaultPrevented) {
                triggerHaptic("light");
                navigateToTab(route.key);
              }
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={meta.full}
                style={styles.tabButton}
              >
                {!isFocused ? (
                  <View style={{ alignItems: "center", gap: 3 }}>
                    <Icon color="#9e9890" size={20} />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 9.5,
                        fontWeight: "700",
                        color: "#8f8a82",
                        letterSpacing: 0.2,
                      }}
                    >
                      {meta.full}
                    </Text>
                  </View>
                ) : (
                  <View style={{ justifyContent: "flex-end", height: "100%", paddingBottom: 6 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "900",
                        color: "#fa8231",
                        letterSpacing: 0.6,
                      }}
                    >
                      {meta.initial}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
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
    shadowOpacity: 0.45,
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
    backgroundColor: "#09090b",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#fa8231",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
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
});
