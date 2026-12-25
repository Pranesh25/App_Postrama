import React, { useEffect, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  G,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from "react-native-svg";

const USE_NATIVE_DRIVER = Platform.OS !== "web";
const CHALK = "rgba(232, 226, 214, 0.58)";
const CHALK_SOFT = "rgba(232, 226, 214, 0.34)";
const ORANGE = "#fa8231";
const GOLD = "#c8a34b";

/**
 * Hand-drawn Noir Sketchbook × Zine doodle backdrop for the Auth screen.
 * Pure vector SVG layers framing the outer edges so the center card stays ultra crisp.
 */
export function AuthDoodleBackdrop() {
  const driftA = useRef(new Animated.Value(0)).current;
  const driftB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(driftA, {
          toValue: 1,
          duration: 3800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(driftA, {
          toValue: 0,
          duration: 3800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(driftB, {
          toValue: 1,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(driftB, {
          toValue: 0,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    loopA.start();
    loopB.start();
    return () => {
      loopA.stop();
      loopB.stop();
    };
  }, [driftA, driftB]);

  const floatA = driftA.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });
  const floatB = driftB.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 7],
  });

  return (
    <View style={styles.layer} pointerEvents="none">
      {/* Subtle warm radial-like ambient glows */}
      <View style={styles.topGlow} />
      <View style={styles.bottomLeftGlow} />

      {/* Top-left: cute sketching character + sparkles + crown */}
      <Animated.View
        style={[
          styles.doodle,
          styles.topLeft,
          { transform: [{ translateY: floatA }] },
        ]}
      >
        <Svg width={132} height={138} viewBox="0 0 132 138">
          {/* Tiny floating crown */}
          <Path
            d="M14 28 L18 16 L27 24 L36 14 L42 26 L47 18 L46 30 Z"
            stroke={GOLD}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="rgba(200,163,75,0.12)"
            opacity={0.9}
          />
          {/* Minimal hand-drawn reading/sketching person */}
          <G stroke={CHALK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none">
            <Circle cx={42} cy={62} r={12} />
            <Path d="M37 60 C38 62 39 62 40 60" />
            <Path d="M44 60 C45 62 46 62 47 60" />
            <Path d="M38 66 C41 69 44 69 46 66" />
            {/* Hair tuft */}
            <Path d="M33 52 C36 45 45 45 50 51" />
            {/* Hoodie shoulders */}
            <Path d="M24 98 C25 82 32 76 42 76 C52 76 59 83 60 98" />
            {/* Hands holding notebook */}
            <Path d="M30 88 L22 104 L52 108 L58 92 Z" stroke={CHALK} fill="#141416" />
            <Line x1={38} y1={90} x2={36} y2={105} stroke={CHALK_SOFT} strokeWidth={1.5} />
            <Line x1={29} y1={94} x2={35} y2={95} stroke={ORANGE} strokeWidth={1.6} />
            <Line x1={28} y1={99} x2={34} y2={100} stroke={CHALK_SOFT} strokeWidth={1.4} />
          </G>
          {/* @ scribble */}
          <G transform="rotate(-12 88 46)">
            <SvgText
              x={82}
              y={52}
              fill={GOLD}
              fontSize={22}
              fontWeight="700"
              opacity={0.62}
            >
              @
            </SvgText>
          </G>
          {/* Little 4-point star */}
          <Path
            d="M98 84 Q99 90 105 91 Q99 92 98 98 Q97 92 91 91 Q97 90 98 84 Z"
            fill={ORANGE}
            opacity={0.78}
          />
          <Circle cx={74} cy={104} r={2.2} fill={GOLD} opacity={0.7} />
        </Svg>
      </Animated.View>

      {/* Top-right: paper airplane + dashed loop + music notes + # scribble */}
      <Animated.View
        style={[
          styles.doodle,
          styles.topRight,
          { transform: [{ translateY: floatB }] },
        ]}
      >
        <Svg width={154} height={150} viewBox="0 0 154 150">
          {/* Dashed flight loop */}
          <Path
            d="M14 96 C32 98 48 80 42 66 C36 52 22 64 34 78 C52 96 86 78 106 46"
            stroke={ORANGE}
            strokeWidth={1.8}
            strokeDasharray="5 5"
            strokeLinecap="round"
            fill="none"
            opacity={0.75}
          />
          {/* Paper airplane */}
          <G transform="translate(96, 18) rotate(-14)">
            <Path
              d="M0 24 L42 6 L20 34 L16 23 Z"
              stroke={CHALK}
              strokeWidth={2}
              strokeLinejoin="round"
              fill="rgba(250,130,49,0.14)"
            />
            <Path
              d="M16 23 L42 6"
              stroke={ORANGE}
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          </G>
          {/* # scribble */}
          <G transform="rotate(14 112 86)">
            <SvgText
              x={106}
              y={94}
              fill={CHALK}
              fontSize={22}
              fontWeight="700"
              opacity={0.48}
            >
              #
            </SvgText>
          </G>
          {/* Speech bubble with heart */}
          <G transform="translate(76, 102)">
            <Path
              d="M12 2 H48 C54 2 58 6 58 12 V26 C58 32 54 36 48 36 H22 L12 44 V36 C6 36 2 32 2 26 V12 C2 6 6 2 12 2 Z"
              stroke={CHALK}
              strokeWidth={1.8}
              fill="rgba(19,19,21,0.85)"
            />
            <Path
              d="M30 27 C24 22 20 18 20 14 C20 11 23 9 26 9 C28 9 29.5 10.5 30 12 C30.5 10.5 32 9 34 9 C37 9 40 11 40 14 C40 18 36 22 30 27 Z"
              fill={ORANGE}
              opacity={0.9}
            />
          </G>
          {/* Sparkle */}
          <Path
            d="M44 22 Q45 27 50 28 Q45 29 44 34 Q43 29 38 28 Q43 27 44 22 Z"
            fill={GOLD}
            opacity={0.85}
          />
        </Svg>
      </Animated.View>

      {/* Mid-left: lightbulb with orange rays */}
      <Animated.View
        style={[
          styles.doodle,
          styles.midLeft,
          { transform: [{ translateY: floatB }] },
        ]}
      >
        <Svg width={78} height={92} viewBox="0 0 78 92">
          <G strokeLinecap="round" strokeLinejoin="round" fill="none">
            <Line x1={32} y1={10} x2={32} y2={18} stroke={ORANGE} strokeWidth={2} />
            <Line x1={12} y1={22} x2={18} y2={28} stroke={ORANGE} strokeWidth={2} />
            <Line x1={52} y1={22} x2={46} y2={28} stroke={ORANGE} strokeWidth={2} />
            <Line x1={6} y1={42} x2={14} y2={42} stroke={GOLD} strokeWidth={1.8} />
            <Path
              d="M22 52 C17 47 16 39 20 32 C24 25 39 25 44 32 C48 39 47 47 42 52 L40 60 H24 Z"
              stroke={CHALK}
              strokeWidth={2}
              fill="rgba(250,130,49,0.08)"
            />
            <Path d="M26 65 H38 M28 70 H36" stroke={GOLD} strokeWidth={2} />
            <Path d="M28 45 C30 39 34 39 36 45" stroke={ORANGE} strokeWidth={1.8} />
          </G>
        </Svg>
      </Animated.View>

      {/* Mid-right: steaming coffee mug */}
      <Animated.View
        style={[
          styles.doodle,
          styles.midRight,
          { transform: [{ translateY: floatA }] },
        ]}
      >
        <Svg width={80} height={84} viewBox="0 0 80 84">
          <G strokeLinecap="round" strokeLinejoin="round" fill="none">
            <Path d="M26 24 C23 19 29 14 26 9" stroke={GOLD} strokeWidth={1.7} opacity={0.8} />
            <Path d="M36 22 C33 17 39 12 36 7" stroke={ORANGE} strokeWidth={1.7} opacity={0.8} />
            <Path d="M46 25 C43 20 49 15 46 10" stroke={CHALK_SOFT} strokeWidth={1.6} />
            <Path
              d="M18 32 H54 V58 C54 66 47 72 36 72 C25 72 18 66 18 58 Z"
              stroke={CHALK}
              strokeWidth={2}
              fill="rgba(255,255,255,0.03)"
            />
            <Path
              d="M54 38 H60 C66 38 68 43 66 49 C64 55 59 56 54 55"
              stroke={CHALK}
              strokeWidth={2}
            />
            <Line x1={14} y1={76} x2={58} y2={76} stroke={CHALK_SOFT} strokeWidth={1.8} />
          </G>
        </Svg>
      </Animated.View>

      {/* Bottom-left: pencil + curved arrow pointing up to card + squiggle */}
      <Animated.View
        style={[
          styles.doodle,
          styles.bottomLeft,
          { transform: [{ translateY: floatA }] },
        ]}
      >
        <Svg width={132} height={112} viewBox="0 0 132 112">
          {/* Playful curved arrow pointing toward card */}
          <Path
            d="M36 86 C30 56 52 38 78 30"
            stroke={GOLD}
            strokeWidth={1.9}
            strokeLinecap="round"
            fill="none"
            opacity={0.78}
          />
          <Path
            d="M68 25 L80 29 L73 40"
            stroke={GOLD}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity={0.78}
          />
          {/* Pencil */}
          <G transform="translate(8, 22) rotate(36)">
            <Rect
              x={0}
              y={0}
              width={44}
              height={12}
              rx={2}
              stroke={CHALK}
              strokeWidth={1.9}
              fill="rgba(250,130,49,0.12)"
            />
            <Path d="M44 0 L56 6 L44 12 Z" stroke={CHALK} strokeWidth={1.8} fill="none" />
            <Path d="M52 4 L56 6 L52 8 Z" fill={ORANGE} />
            <Line x1={8} y1={0} x2={8} y2={12} stroke={ORANGE} strokeWidth={1.8} />
          </G>
          {/* Wavy squiggle */}
          <Path
            d="M52 96 Q60 88 68 96 T84 96 T100 96"
            stroke={ORANGE}
            strokeWidth={1.8}
            strokeLinecap="round"
            fill="none"
            opacity={0.62}
          />
        </Svg>
      </Animated.View>

      {/* Bottom-right: open notebook + music note + stars */}
      <Animated.View
        style={[
          styles.doodle,
          styles.bottomRight,
          { transform: [{ translateY: floatB }] },
        ]}
      >
        <Svg width={132} height={116} viewBox="0 0 132 116">
          {/* Music note */}
          <G stroke={ORANGE} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.82}>
            <Path d="M98 30 V12 L114 8 V26" />
            <Circle cx={94} cy={30} r={4} fill={ORANGE} stroke="none" />
            <Circle cx={110} cy={26} r={4} fill={ORANGE} stroke="none" />
          </G>
          {/* Open sketchbook */}
          <G stroke={CHALK} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none">
            <Path d="M22 66 C34 60 50 62 60 68 V96 C50 90 34 88 22 94 Z" fill="rgba(19,19,21,0.7)" />
            <Path d="M98 66 C86 60 70 62 60 68 V96 C70 90 86 88 98 94 Z" fill="rgba(19,19,21,0.7)" />
            <Line x1={30} y1={74} x2={52} y2={74} stroke={CHALK_SOFT} strokeWidth={1.4} />
            <Line x1={30} y1={81} x2={48} y2={81} stroke={ORANGE} strokeWidth={1.4} />
            <Line x1={68} y1={74} x2={90} y2={74} stroke={CHALK_SOFT} strokeWidth={1.4} />
            <Line x1={68} y1={81} x2={84} y2={81} stroke={GOLD} strokeWidth={1.4} />
          </G>
          {/* Little stars */}
          <Path
            d="M36 32 Q37 38 43 39 Q37 40 36 46 Q35 40 29 39 Q35 38 36 32 Z"
            fill={GOLD}
            opacity={0.78}
          />
          <Circle cx={62} cy={46} r={2} fill={CHALK} opacity={0.5} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Hand-drawn orange scribble ring framing the centered Postrama emblem.
 */
export function ScribbleRing({ size = 84 }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 84 84"
      style={styles.scribbleRingSvg}
    >
      <Path
        d="M44 7 C65 6 79 22 77 44 C75 65 59 78 39 76 C19 74 7 58 9 38 C11 19 25 8 46 10"
        stroke={ORANGE}
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
        opacity={0.9}
      />
      <Path
        d="M40 11 C61 10 73 24 72 42 C71 61 55 74 37 72 C20 70 11 55 12 37"
        stroke={GOLD}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeDasharray="6 6"
        fill="none"
        opacity={0.75}
      />
    </Svg>
  );
}

/**
 * Expressive orange highlighter swoosh underline (inspired by Doodle B).
 */
export function HighlighterSwoosh({ width = 148 }: { width?: number }) {
  return (
    <Svg width={width} height={12} viewBox="0 0 148 12">
      <Path
        d="M4 8 C42 2 106 3 144 7"
        stroke="rgba(250,130,49,0.75)"
        strokeWidth={5}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M18 10 C56 6 102 6 136 9"
        stroke="rgba(200,163,75,0.45)"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/**
 * Wavy orange hand-drawn underline beneath the hero accent word (from Doodle A).
 */
export function WavyUnderline({ width = 82 }: { width?: number }) {
  return (
    <Svg width={width} height={10} viewBox="0 0 82 10">
      <Path
        d="M2 6 Q11 1 20 6 T38 6 T56 6 T74 6 L80 4"
        stroke={ORANGE}
        strokeWidth={2.8}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/**
 * Tiny 4-point gold sparkle burst positioned on the CTA button corner.
 */
export function CtaSparkle() {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28">
      <Path
        d="M15 2 Q16 10 24 11 Q16 12 15 20 Q14 12 6 11 Q14 10 15 2 Z"
        fill={GOLD}
      />
      <Path
        d="M6 19 Q6.5 22 9.5 22.5 Q6.5 23 6 26 Q5.5 23 2.5 22.5 Q5.5 22 6 19 Z"
        fill={ORANGE}
      />
    </Svg>
  );
}

/**
 * Crisp 4-color Google "G" mark for the Continue with Google button.
 */
export function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  );
}

/**
 * Cute tiny curved arrow next to "Browse as guest".
 */
export function GuestCurvedArrow() {
  return (
    <Svg width={22} height={14} viewBox="0 0 22 14">
      <Path
        d="M2 10 C8 11 13 9 18 5"
        stroke={GOLD}
        strokeWidth={1.6}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M13 4 L19 4.5 L17 10"
        stroke={GOLD}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  topGlow: {
    position: "absolute",
    top: -110,
    alignSelf: "center",
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: "rgba(250, 130, 49, 0.11)",
  },
  bottomLeftGlow: {
    position: "absolute",
    bottom: -90,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(200, 163, 75, 0.08)",
  },
  doodle: {
    position: "absolute",
  },
  topLeft: {
    top: 10,
    left: -8,
  },
  topRight: {
    top: 4,
    right: -12,
  },
  midLeft: {
    top: "38%",
    left: -14,
    opacity: 0.72,
  },
  midRight: {
    top: "41%",
    right: -14,
    opacity: 0.72,
  },
  bottomLeft: {
    bottom: 6,
    left: -6,
  },
  bottomRight: {
    bottom: 4,
    right: -8,
  },
  scribbleRingSvg: {
    position: "absolute",
    top: 0,
    left: 0,
  },
});
