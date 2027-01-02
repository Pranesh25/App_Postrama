import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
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
const HOME_SIZE = 40;
const SIDE_MARGIN = 12;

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

/**
 * Pinned Home + Swipeable Doodle Bottom Nav Bar:
 * - Left: FIXED Home button (pure black circle + orbiting doodled orange dashes + white Brush/Mono icon)
 * - Right: Horizontal swipeable rail carrying EVERY Postrama feature — slides cleanly behind Home!
 * - Inactive item: full label (Search, Community, Blog, Journal, Live...)
 * - Active item: bold orange Capital Initial (H, S, C, B, J, L...)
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

  const activeRouteName = state.routes[state.index]?.name;
  const isHomeActive =
    (activeRouteName === "index" || pathname === "/" || pathname === "/feed") &&
    !pathname.startsWith("/blog") &&
    !pathname.startsWith("/journal") &&
    !pathname.startsWith("/live") &&
    !pathname.startsWith("/video");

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

  const ringRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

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
      <View style={styles.barShell}>
        {/* Horizontal swipeable rail — scrolls behind the pinned Home dock on the left */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingLeft: 86,
            paddingRight: 16,
            alignItems: "center",
            height: BAR_HEIGHT,
            gap: 4,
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
                  isActive && styles.railItemActive,
                  pressed && { opacity: 0.78 },
                ]}
              >
                <Icon color={isActive ? "#f5f0e6" : "#9e9890"} size={21} />
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: isActive ? 11.5 : 9.5,
                    fontWeight: isActive ? "900" : "700",
                    color: isActive ? "#fa8231" : "#8f8a82",
                    letterSpacing: isActive ? 0.6 : 0.15,
                  }}
                >
                  {isActive ? item.initial : item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* PINNED LEFT HOME DOCK (opaque background so swiping icons slide cleanly BEHIND it!) */}
        <View style={styles.pinnedHomeDock}>
          <Pressable
            onPress={handleHomePress}
            accessibilityRole="tab"
            accessibilityState={{ selected: isHomeActive }}
            accessibilityLabel="Home"
            style={{ alignItems: "center", justifyContent: "center" }}
          >
            <View style={styles.homeCircleWrap}>
              {isHomeActive ? (
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: -4,
                    left: -4,
                    width: HOME_SIZE + 8,
                    height: HOME_SIZE + 8,
                    transform: [{ rotate: ringRotate }],
                  }}
                >
                  <Svg width={HOME_SIZE + 8} height={HOME_SIZE + 8} viewBox="0 0 60 60">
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

              <View
                style={[
                  styles.homeCircle,
                  isHomeActive && styles.homeCircleActive,
                ]}
              >
                <DoodleHome color={isHomeActive ? "#f5f0e6" : "#b5b0a8"} size={25} />
              </View>
            </View>
            <Text
              style={{
                fontSize: isHomeActive ? 11.5 : 9.5,
                fontWeight: isHomeActive ? "900" : "700",
                color: isHomeActive ? "#fa8231" : "#8f8a82",
                marginTop: 2,
              }}
            >
              {isHomeActive ? "H" : "Home"}
            </Text>
          </Pressable>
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
    paddingTop: 6,
    backgroundColor: "#000000",
  },
  barShell: {
    width: "100%",
    maxWidth: 680,
    height: BAR_HEIGHT,
    borderRadius: 22,
    backgroundColor: "#121214",
    borderWidth: 1.2,
    borderColor: "#2a2926",
    overflow: "hidden",
    position: "relative",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 14,
  },
  scrollRail: {
    flex: 1,
    height: BAR_HEIGHT,
  },
  railItem: {
    minWidth: 62,
    height: 48,
    paddingHorizontal: 8,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  railItemActive: {
    backgroundColor: "#09090b",
    borderWidth: 1.2,
    borderStyle: "dashed",
    borderColor: "#fa8231",
  },
  pinnedHomeDock: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    width: 78,
    backgroundColor: "#0a0a0c",
    borderRightWidth: 1.2,
    borderRightColor: "#2e2c2a",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    shadowColor: "#000000",
    shadowOffset: { width: 8, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 12,
    elevation: 16,
  },
  homeCircleWrap: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  homeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#141416",
    alignItems: "center",
    justifyContent: "center",
  },
  homeCircleActive: {
    backgroundColor: "#000000",
    borderWidth: 1,
    borderColor: "rgba(250,130,49,0.4)",
  },
});
