import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import {
  Home,
  MessageCircle,
  Search,
  User,
  Users,
} from "lucide-react-native";

const USE_NATIVE_DRIVER = Platform.OS !== "web";
const HIDDEN_ROUTES = new Set(["settings"]);
const ROUTE_ALIASES: Record<string, string> = { settings: "profile" };
const BAR_HEIGHT = 62;
const CIRCLE_SIZE = 50;
const NOTCH_OVERHANG = 18; // Cradles the circle deeper inside the U-notch like the reference
const SIDE_MARGIN = 14;
const CORNER_R = 22;

const ICON_MAP: Record<
  string,
  React.ComponentType<{ color: string; size: number; strokeWidth?: number }>
> = {
  index: Home,
  search: Search,
  communities: Users,
  messages: MessageCircle,
  profile: User,
};

function buildNotchedTrackPath(trackW: number, centerX: number): string {
  // True symmetric semi-circular U-notch cradling the 50px orange circle
  // with an even ~7px gap all around.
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
 * Custom animated curved-notch bottom navigation bar matching Postrama's
 * noir (#0f0f0f) + orange (#fa8231) palette.
 * Uses a GPU-translated SVG notch track + floating circle driven by
 * Animated.spring (useNativeDriver: true) for smooth 60fps transitions across
 * iOS, Android, Expo Go, Lovable Quick View, and Web.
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

  const count = Math.max(1, visibleRoutes.length);
  const innerPad = 12;
  const usableW = Math.max(100, barWidth - innerPad * 2);
  const tabW = usableW / count;

  // Center X of first and last tabs inside barWidth
  const firstCenter = innerPad + tabW / 2;
  const lastCenter = innerPad + tabW * (count - 0.5);

  // Oversized track SVG with integer center so the notch stays razor-sharp
  const trackW = Math.round(barWidth) * 3;
  const trackNotchCenter = trackW / 2;
  const trackPath = useMemo(
    () => buildNotchedTrackPath(trackW, trackNotchCenter),
    [trackW, trackNotchCenter]
  );

  const notchTranslateX = animIndex.interpolate({
    inputRange:
      count > 1 ? [0, count - 1] : [0, 1],
    outputRange:
      count > 1
        ? [firstCenter - trackNotchCenter, lastCenter - trackNotchCenter]
        : [firstCenter - trackNotchCenter, firstCenter - trackNotchCenter],
  });

  const circleTranslateX = animIndex.interpolate({
    inputRange:
      count > 1 ? [0, count - 1] : [0, 1],
    outputRange:
      count > 1
        ? [firstCenter - CIRCLE_SIZE / 2, lastCenter - CIRCLE_SIZE / 2]
        : [firstCenter - CIRCLE_SIZE / 2, firstCenter - CIRCLE_SIZE / 2],
  });

  const ActiveIcon = ICON_MAP[visibleRoutes[activeVisibleIndex]?.name] ?? Home;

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
          {visibleRoutes.map((route, idx) => {
            const isFocused = idx === activeVisibleIndex;
            const Icon = ICON_MAP[route.name] ?? Home;

            const onPress = () => {
              const event = emitter?.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              const onAliasSubpage = activeRouteName !== effectiveRouteName && route.name === effectiveRouteName;
              if ((!isFocused || onAliasSubpage) && !event?.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={route.name}
                style={styles.tabButton}
              >
                {!isFocused ? (
                  <Icon color="#b5b5bb" size={21} strokeWidth={1.8} />
                ) : null}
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
});
