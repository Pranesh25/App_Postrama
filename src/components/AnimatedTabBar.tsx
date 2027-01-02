import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import {
  DoodleBadges,
  DoodleBlog,
  DoodleChats,
  DoodleCompete,
  DoodleHome,
  DoodleItch,
  DoodleJournal,
  DoodleLeaders,
  DoodleLive,
  DoodleProfile,
  DoodleReels,
  DoodleSearch,
  DoodleSettings,
  DoodleSpaces,
  DoodleTrending,
  DoodleVideos,
} from "@/components/ui/DoodleIcons";
import { triggerHaptic } from "@/lib/utils/haptics";

const USE_NATIVE_DRIVER = Platform.OS !== "web";
const BAR_HEIGHT = 62;
const CIRCLE_SIZE = 50;
const NOTCH_OVERHANG = 18;
const SIDE_MARGIN = 14;
const CORNER_R = 22;
const VISIBLE_SLOTS = 5;
const BAR_BG = "#141416";

type RailItem = {
  id: string;
  label: string;
  initial: string;
  tabName?: string;
  route: string;
  Icon: React.ComponentType<{ color?: string; size?: number }>;
};

const SCROLL_ITEMS: RailItem[] = [
  { id: "search", label: "Search", initial: "S", tabName: "search", route: "/(tabs)/search", Icon: DoodleSearch },
  { id: "communities", label: "Community", initial: "C", tabName: "communities", route: "/(tabs)/communities", Icon: DoodleSpaces },
  { id: "messages", label: "Chat", initial: "C", tabName: "messages", route: "/(tabs)/messages", Icon: DoodleChats },
  { id: "profile", label: "Profile", initial: "P", tabName: "profile", route: "/(tabs)/profile", Icon: DoodleProfile },
  { id: "blog", label: "Blog", initial: "B", route: "/blog", Icon: DoodleBlog },
  { id: "journal", label: "Journal", initial: "J", route: "/journal", Icon: DoodleJournal },
  { id: "live", label: "Live", initial: "L", route: "/live", Icon: DoodleLive },
  { id: "videos", label: "Videos", initial: "V", route: "/video", Icon: DoodleVideos },
  { id: "clips", label: "Clips", initial: "C", route: "/video/reels", Icon: DoodleReels },
  { id: "trending", label: "Trending", initial: "T", route: "/trending", Icon: DoodleTrending },
  { id: "compete", label: "Compete", initial: "C", route: "/compete", Icon: DoodleCompete },
  { id: "leaders", label: "Leaders", initial: "L", route: "/leaderboards", Icon: DoodleLeaders },
  { id: "badges", label: "Badges", initial: "B", route: "/achievements", Icon: DoodleBadges },
  { id: "itch", label: "Itch", initial: "I", route: "/itch", Icon: DoodleItch },
  { id: "settings", label: "Settings", initial: "S", route: "/(tabs)/settings", Icon: DoodleSettings },
];

function buildNotchedBarPath(width: number, centerX: number): string {
  const outer = 48;
  const inner = 29;
  const depth = 39;

  const leftEdge = Math.max(centerX - outer, 0);
  const rightEdge = Math.min(centerX + outer, width);

  return [
    `M 0 0`,
    `L ${leftEdge} 0`,
    `C ${centerX - inner} 0, ${centerX - inner} ${depth}, ${centerX} ${depth}`,
    `C ${centerX + inner} ${depth}, ${centerX + inner} 0, ${rightEdge} 0`,
    `L ${width} 0`,
    `L ${width} ${BAR_HEIGHT}`,
    `L 0 ${BAR_HEIGHT}`,
    `Z`,
  ].join(" ");
}

/**
 * Curvy-Notch Pinned Home + 5-Slot Swipeable Doodle Bottom Nav Bar:
 * - Signature curved dip cradles the floating pure-black Home circle
 * - Only 5 icons visible at a time (fixed Home + 4 scrollable slots)
 * - Swipe horizontally to reveal the rest; icons slide cleanly BEHIND Home
 * - Inactive item: full label | Active item: bold orange capital initial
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
  const pathname = usePathname() || "/";

  const [barWidth, setBarWidth] = useState(
    Math.min(Math.max(Dimensions.get("window").width - SIDE_MARGIN * 2, 280), 680)
  );

  const activeRouteName = state.routes[state.index]?.name;
  const isHomeActive =
    (activeRouteName === "index" || pathname === "/" || pathname === "/feed") &&
    !pathname.startsWith("/blog") &&
    !pathname.startsWith("/journal") &&
    !pathname.startsWith("/live") &&
    !pathname.startsWith("/video") &&
    !pathname.startsWith("/trending") &&
    !pathname.startsWith("/compete") &&
    !pathname.startsWith("/leaderboards") &&
    !pathname.startsWith("/achievements") &&
    !pathname.startsWith("/itch");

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
    if (isHomeActive) {
      popScale.setValue(0.88);
      Animated.spring(popScale, {
        toValue: 1,
        stiffness: 280,
        damping: 16,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    }
  }, [isHomeActive, popScale]);

  const ringRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const innerPad = 10;
  const slotWidth = Math.max((barWidth - innerPad * 2) / VISIBLE_SLOTS, 52);
  const homeCenterX = innerPad + slotWidth * 0.5;
  const homeDockEnd = innerPad + slotWidth;

  const fullBarPath = useMemo(
    () => buildNotchedBarPath(barWidth, homeCenterX),
    [barWidth, homeCenterX]
  );

  const leftMaskWidth = Math.min(homeDockEnd + 4, barWidth);
  const leftMaskPath = useMemo(
    () => buildNotchedBarPath(leftMaskWidth, homeCenterX),
    [leftMaskWidth, homeCenterX]
  );

  const handleHomePress = () => {
    triggerHaptic("light");
    const homeRoute = state.routes.find((r) => r.name === "index");
    if (homeRoute) {
      const event = emitter?.emit({
        type: "tabPress",
        target: homeRoute.key,
        canPreventDefault: true,
      });
      if (!event?.defaultPrevented) {
        navigateToTab(homeRoute.key);
        return;
      }
    }
    router.push("/");
  };

  const handleItemPress = (item: RailItem) => {
    triggerHaptic("light");
    if (item.tabName) {
      const target = state.routes.find((r) => r.name === item.tabName);
      if (target) {
        const event = emitter?.emit({
          type: "tabPress",
          target: target.key,
          canPreventDefault: true,
        });
        if (!event?.defaultPrevented) {
          navigateToTab(target.key);
          return;
        }
      }
    }
    router.push(item.route as never);
  };

  return (
    <View
      style={[
        styles.outerWrap,
        { paddingBottom: Math.max(bottomInset, 10) },
      ]}
      pointerEvents="box-none"
    >
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 120 && Math.abs(w - barWidth) > 1) {
            setBarWidth(w);
          }
        }}
        style={[
          styles.barShell,
          { width: "100%", maxWidth: 680 },
        ]}
      >
        {/* Curvy SVG background track */}
        <View style={styles.barClip}>
          <Svg width={barWidth} height={BAR_HEIGHT} style={StyleSheet.absoluteFill}>
            <Path d={fullBarPath} fill={BAR_BG} />
          </Svg>

          {/* Horizontal swipeable rail (4 visible slots beside Home; slides behind Home dock!) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingLeft: homeDockEnd,
              paddingRight: innerPad,
              alignItems: "center",
              height: BAR_HEIGHT,
            }}
            style={styles.scrollRail}
          >
            {SCROLL_ITEMS.map((item) => {
              const isActive = item.tabName
                ? activeRouteName === item.tabName
                : pathname.startsWith(item.route);
              const Icon = item.Icon;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleItemPress(item)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={item.label}
                  style={({ pressed }) => [
                    styles.railItem,
                    { width: slotWidth },
                    pressed && { opacity: 0.72 },
                  ]}
                >
                  <View
                    style={[
                      styles.iconSlot,
                      isActive && styles.iconSlotActive,
                    ]}
                  >
                    <Icon color={isActive ? "#f5f0e6" : "#9e9890"} size={20} />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: isActive ? 11.5 : 9.5,
                      fontWeight: isActive ? "900" : "700",
                      color: isActive ? "#fa8231" : "#8f8a82",
                      letterSpacing: isActive ? 0.6 : 0.15,
                      marginTop: 2,
                    }}
                  >
                    {isActive ? item.initial : item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Opaque curvy mask on the left so scrolled icons disappear cleanly BEHIND Home */}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: leftMaskWidth,
              height: BAR_HEIGHT,
            }}
          >
            <Svg width={leftMaskWidth} height={BAR_HEIGHT}>
              <Path d={leftMaskPath} fill={BAR_BG} />
            </Svg>
          </View>

          {/* Soft right-edge fade right beside the pinned Home notch */}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: leftMaskWidth - 1,
              width: 18,
              height: BAR_HEIGHT,
            }}
          >
            <Svg width={18} height={BAR_HEIGHT}>
              <Defs>
                <LinearGradient id="homeEdgeFade" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={BAR_BG} stopOpacity="0.95" />
                  <Stop offset="1" stopColor={BAR_BG} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={18} height={BAR_HEIGHT} fill="url(#homeEdgeFade)" />
            </Svg>
          </View>

          {/* Label under the curved Home dip */}
          <Pressable
            onPress={handleHomePress}
            accessibilityRole="tab"
            accessibilityState={{ selected: isHomeActive }}
            accessibilityLabel="Home"
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              width: homeDockEnd,
              height: BAR_HEIGHT,
              alignItems: "center",
              justifyContent: "flex-end",
              paddingBottom: 6,
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: isHomeActive ? 12 : 9.5,
                fontWeight: isHomeActive ? "900" : "700",
                color: isHomeActive ? "#fa8231" : "#8f8a82",
                letterSpacing: isHomeActive ? 0.6 : 0.15,
              }}
            >
              {isHomeActive ? "H" : "Home"}
            </Text>
          </Pressable>
        </View>

        {/* Floating pure-black Home circle cradled inside the curved SVG notch */}
        <Pressable
          onPress={handleHomePress}
          accessibilityRole="tab"
          accessibilityState={{ selected: isHomeActive }}
          accessibilityLabel="Home"
          style={[
            styles.floatingHomeHit,
            { left: homeCenterX - CIRCLE_SIZE / 2 },
          ]}
        >
          <Animated.View
            style={[
              styles.floatingCircle,
              isHomeActive ? styles.floatingCircleActive : styles.floatingCircleInactive,
              { transform: [{ scale: popScale }] },
            ]}
          >
            {isHomeActive ? (
              <Animated.View
                pointerEvents="none"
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
            ) : null}

            <DoodleHome color={isHomeActive ? "#f5f0e6" : "#a8a29a"} size={26} />
          </Animated.View>
        </Pressable>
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
    position: "relative",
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
    position: "relative",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 12,
  },
  scrollRail: {
    flex: 1,
    height: BAR_HEIGHT,
  },
  railItem: {
    height: BAR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSlot: {
    width: 34,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSlotActive: {
    backgroundColor: "#09090b",
    borderWidth: 1.2,
    borderStyle: "dashed",
    borderColor: "#fa8231",
  },
  floatingHomeHit: {
    position: "absolute",
    top: 0,
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    zIndex: 20,
  },
  floatingCircle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  floatingCircleActive: {
    backgroundColor: "#09090b",
    shadowColor: "#fa8231",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 14,
  },
  floatingCircleInactive: {
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "#2d2c29",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 8,
  },
});
