import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

interface SplashScreenProps {
  ready: boolean;
  onFinish: () => void;
}

const USE_NATIVE_DRIVER = Platform.OS !== "web";
const MIN_SPLASH_MS = 3500;
const CHALK = "rgba(232, 226, 214, 0.52)";
const ORANGE = "#fa8231";
const GOLD = "#c8a34b";

/**
 * Concept 2 — "Paper Plane Launch" splash screen (3.5s).
 * Seamless #0b0b0c handoff into the Noir Sketchbook × Zine Doodles Auth screen.
 * Uses pure StyleSheet.create + react-native-svg + core Animated API (no SVG
 * `origin` props, so zero React DOM warnings on Web).
 */
export function SplashScreen({ ready, onFinish }: SplashScreenProps) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.78)).current;
  const planeProgress = useRef(new Animated.Value(0)).current;
  const planeHover = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(14)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const driftA = useRef(new Animated.Value(0)).current;
  const driftB = useRef(new Animated.Value(0)).current;

  const mountedAt = useRef(Date.now());
  const exiting = useRef(false);

  useEffect(() => {
    // Choreographed entrance: logo pops in, paper plane launches upward, wordmark rises.
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 58,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(planeProgress, {
        toValue: 1,
        duration: 1150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.sequence([
        Animated.delay(260),
        Animated.parallel([
          Animated.timing(textOpacity, {
            toValue: 1,
            duration: 520,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(textTranslateY, {
            toValue: 0,
            duration: 520,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]),
      ]),
      // Linear progress fill matching the 3.5s splash hold
      Animated.timing(progress, {
        toValue: 1,
        duration: MIN_SPLASH_MS - 120,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
    ]).start();

    // Gentle hover on the paper plane & outer doodles
    const hoverLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(planeHover, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(planeHover, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(driftA, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(driftA, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(driftB, {
          toValue: 1,
          duration: 3800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(driftB, {
          toValue: 0,
          duration: 3800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    hoverLoop.start();
    loopA.start();
    loopB.start();

    return () => {
      hoverLoop.stop();
      loopA.stop();
      loopB.stop();
    };
  }, [
    driftA,
    driftB,
    logoOpacity,
    logoScale,
    planeHover,
    planeProgress,
    progress,
    textOpacity,
    textTranslateY,
  ]);

  useEffect(() => {
    if (!ready || exiting.current) return;
    const elapsed = Date.now() - mountedAt.current;
    const waitMs = Math.max(0, MIN_SPLASH_MS - elapsed);

    const timer = setTimeout(() => {
      if (exiting.current) return;
      exiting.current = true;
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(() => onFinish());
    }, waitMs);

    return () => clearTimeout(timer);
  }, [ready, containerOpacity, onFinish]);

  const planeX = planeProgress.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [-130, -28, 64],
  });
  const planeY = planeProgress.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [92, 18, -66],
  });
  const planeBob = planeHover.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });
  const planeRotate = planeProgress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ["18deg", "-6deg", "-16deg"],
  });

  const floatA = driftA.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });
  const floatB = driftB.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 7],
  });

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["6%", "100%"],
  });

  return (
    <Animated.View
      style={[styles.overlay, { opacity: containerOpacity }]}
      pointerEvents="auto"
    >
      {/* Subtle floating edge doodles matching AuthScreen */}
      <View style={styles.backdrop} pointerEvents="none">
        <Animated.View
          style={[
            styles.doodle,
            styles.topLeft,
            { transform: [{ translateY: floatA }] },
          ]}
        >
          <Svg width={96} height={88} viewBox="0 0 96 88">
            <Path
              d="M18 30 L22 18 L31 26 L40 16 L46 28 L51 20 L49 32 Z"
              stroke={GOLD}
              strokeWidth={1.8}
              strokeLinejoin="round"
              fill="rgba(200,163,75,0.14)"
            />
            <Path
              d="M66 54 Q67 61 74 62 Q67 63 66 70 Q65 63 58 62 Q65 61 66 54 Z"
              fill={GOLD}
              opacity={0.85}
            />
            <Circle cx={28} cy={62} r={2.2} fill={ORANGE} opacity={0.75} />
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.doodle,
            styles.topRight,
            { transform: [{ translateY: floatB }] },
          ]}
        >
          <Svg width={86} height={86} viewBox="0 0 86 86">
            <G strokeLinecap="round" strokeLinejoin="round" fill="none">
              <Line x1={42} y1={14} x2={42} y2={22} stroke={ORANGE} strokeWidth={2} />
              <Line x1={22} y1={26} x2={28} y2={32} stroke={ORANGE} strokeWidth={2} />
              <Line x1={62} y1={26} x2={56} y2={32} stroke={GOLD} strokeWidth={1.8} />
              <Path
                d="M32 52 C27 47 26 39 30 33 C34 27 49 27 54 33 C58 39 57 47 52 52 L50 58 H34 Z"
                stroke={CHALK}
                strokeWidth={1.8}
                fill="rgba(250,130,49,0.08)"
              />
              <Path d="M36 63 H48" stroke={GOLD} strokeWidth={1.8} />
            </G>
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.doodle,
            styles.bottomLeft,
            { transform: [{ translateY: floatB }] },
          ]}
        >
          <Svg width={104} height={84} viewBox="0 0 104 84">
            <Path
              d="M22 18 H56 C62 18 66 22 66 28 V42 C66 48 62 52 56 52 H32 L22 60 V52 C16 52 12 48 12 42 V28 C12 22 16 18 22 18 Z"
              stroke={CHALK}
              strokeWidth={1.7}
              fill="rgba(19,19,21,0.75)"
            />
            <Path
              d="M39 43 C34 38 30 35 30 31 C30 28 33 26 36 26 C37.5 26 38.5 27.2 39 28.5 C39.5 27.2 40.5 26 42 26 C45 26 48 28 48 31 C48 35 44 38 39 43 Z"
              fill={ORANGE}
              opacity={0.9}
            />
            <Path
              d="M78 60 Q79 64 83 65 Q79 66 78 70 Q77 66 73 65 Q77 64 78 60 Z"
              fill={ORANGE}
              opacity={0.8}
            />
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.doodle,
            styles.bottomRight,
            { transform: [{ translateY: floatA }] },
          ]}
        >
          <Svg width={98} height={88} viewBox="0 0 98 88">
            <G transform="translate(22 30) rotate(-28)">
              <Rect
                x={0}
                y={0}
                width={38}
                height={10}
                rx={2}
                stroke={CHALK}
                strokeWidth={1.7}
                fill="rgba(250,130,49,0.12)"
              />
              <Path d="M38 0 L49 5 L38 10 Z" stroke={CHALK} strokeWidth={1.6} fill="none" />
              <Path d="M45 3.3 L49 5 L45 6.7 Z" fill={ORANGE} />
            </G>
            <Path
              d="M28 66 Q36 59 44 66 T60 66 T76 66"
              stroke={GOLD}
              strokeWidth={1.7}
              strokeLinecap="round"
              fill="none"
              opacity={0.72}
            />
          </Svg>
        </Animated.View>
      </View>

      {/* Top spacer */}
      <View style={styles.spacer} />

      {/* Center Paper Plane Launch stage */}
      <View style={styles.center}>
        <View style={styles.stage}>
          {/* Ambient radial glow */}
          <Svg width={250} height={250} style={styles.glowSvg}>
            <Defs>
              <RadialGradient id="planeGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#fa8231" stopOpacity="0.22" />
                <Stop offset="48%" stopColor="#c8a34b" stopOpacity="0.08" />
                <Stop offset="100%" stopColor="#0b0b0c" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={125} cy={125} r={125} fill="url(#planeGlow)" />
          </Svg>

          {/* Dashed swirling flight loop */}
          <Svg width={240} height={210} viewBox="0 0 240 210" style={styles.trailSvg}>
            <Path
              d="M12 184 C36 144 156 156 176 112 C194 72 150 36 102 52 C58 66 56 122 108 134 C144 142 174 102 186 44"
              stroke={ORANGE}
              strokeWidth={2.2}
              strokeDasharray="6 6"
              strokeLinecap="round"
              fill="none"
              opacity={0.82}
            />
            {/* Tiny sparkle near loop crest */}
            <Path
              d="M66 42 Q67 48 73 49 Q67 50 66 56 Q65 50 59 49 Q65 48 66 42 Z"
              fill={GOLD}
              opacity={0.9}
            />
          </Svg>

          {/* Centered Postrama emblem inside dashed scribble ring */}
          <Animated.View
            style={[
              styles.logoRingWrap,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Svg width={94} height={94} viewBox="0 0 94 94" style={styles.ringSvg}>
              <Circle
                cx={47}
                cy={47}
                r={42}
                stroke={ORANGE}
                strokeWidth={1.9}
                strokeDasharray="7 6"
                fill="none"
                opacity={0.88}
              />
              <Circle
                cx={47}
                cy={47}
                r={36}
                stroke={GOLD}
                strokeWidth={1.1}
                fill="none"
                opacity={0.38}
              />
            </Svg>
            <View style={styles.logoWrap}>
              <Image
                source={require("../../assets/postrama-logo.png")}
                style={styles.logoImg}
                resizeMode="contain"
              />
            </View>
          </Animated.View>

          {/* Launching hand-drawn paper airplane */}
          <Animated.View
            style={[
              styles.planeWrap,
              {
                transform: [
                  { translateX: planeX },
                  { translateY: planeY },
                  { translateY: planeBob },
                  { rotate: planeRotate },
                ],
              },
            ]}
          >
            <Svg width={50} height={42} viewBox="0 0 50 42">
              <Path
                d="M2 24 L46 4 L25 38 L20 24 Z"
                stroke="#f5f0e6"
                strokeWidth={2.2}
                strokeLinejoin="round"
                fill="rgba(250, 130, 49, 0.28)"
              />
              <Path
                d="M20 24 L46 4"
                stroke={ORANGE}
                strokeWidth={1.9}
                strokeLinecap="round"
              />
              <Path
                d="M19 32 L25 38 L27 29"
                stroke={GOLD}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
          </Animated.View>
        </View>

        {/* Wordmark + wavy orange underline + tagline */}
        <Animated.View
          style={[
            styles.wordmarkWrap,
            {
              opacity: textOpacity,
              transform: [{ translateY: textTranslateY }],
            },
          ]}
        >
          <View style={styles.wordmarkRow}>
            <Text style={styles.wordmark}>Post</Text>
            <View style={styles.accentWrap}>
              <Text style={[styles.wordmark, styles.wordmarkAccent]}>rama</Text>
              <Svg width={86} height={10} viewBox="0 0 86 10" style={styles.waveSvg}>
                <Path
                  d="M2 6 Q11 1 20 6 T38 6 T56 6 T74 6 L84 4"
                  stroke={ORANGE}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            </View>
          </View>
          <Text style={styles.tagline}>
            Quiet feeds, real threads & doodles.
          </Text>
        </Animated.View>
      </View>

      {/* Bottom sleek dashed orange progress bar */}
      <View style={styles.progressWrap}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    elevation: 999,
    backgroundColor: "#0b0b0c",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 28,
    paddingVertical: 52,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  doodle: {
    position: "absolute",
  },
  topLeft: {
    top: 32,
    left: 8,
  },
  topRight: {
    top: 28,
    right: 4,
  },
  bottomLeft: {
    bottom: 72,
    left: 6,
  },
  bottomRight: {
    bottom: 66,
    right: 4,
  },
  spacer: {
    height: 12,
  },
  center: {
    alignItems: "center",
  },
  stage: {
    width: 240,
    height: 210,
    alignItems: "center",
    justifyContent: "center",
  },
  glowSvg: {
    position: "absolute",
  },
  trailSvg: {
    position: "absolute",
  },
  logoRingWrap: {
    width: 94,
    height: 94,
    alignItems: "center",
    justifyContent: "center",
  },
  ringSvg: {
    position: "absolute",
  },
  logoWrap: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#000000",
    borderWidth: 1,
    borderColor: "rgba(250, 130, 49, 0.25)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoImg: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  planeWrap: {
    position: "absolute",
  },
  wordmarkWrap: {
    marginTop: 8,
    alignItems: "center",
  },
  wordmarkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  accentWrap: {
    alignItems: "center",
  },
  wordmark: {
    fontSize: 36,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: "#f5f0e6",
  },
  wordmarkAccent: {
    color: "#fa8231",
  },
  waveSvg: {
    marginTop: -2,
  },
  tagline: {
    marginTop: 8,
    fontSize: 13.5,
    fontWeight: "500",
    color: "#9e9890",
    letterSpacing: 0.1,
  },
  progressWrap: {
    width: "100%",
    maxWidth: 168,
    alignItems: "center",
  },
  progressTrack: {
    width: "100%",
    height: 4,
    borderRadius: 999,
    backgroundColor: "#242220",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#fa8231",
  },
});
