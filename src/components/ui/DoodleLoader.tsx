import React, { useEffect, useRef } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

interface DoodleLoaderProps {
  size?: number;
  label?: string;
}

/**
 * Playful hand-drawn orange + gold scribble-ring loader used across
 * profile loading, image compression, and uploads.
 */
export function DoodleLoader({ size = 48, label }: DoodleLoaderProps) {
  const spin = useRef(new Animated.Value(0)).current;
  const twinkle = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1450,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );
    const twinkleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, {
          toValue: 1,
          duration: 600,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(twinkle, {
          toValue: 0.3,
          duration: 600,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    spinLoop.start();
    twinkleLoop.start();
    return () => {
      spinLoop.stop();
      twinkleLoop.stop();
    };
  }, [spin, twinkle]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={{ alignItems: "center", justifyContent: "center", gap: 8 }}>
      <View
        style={{
          width: size + 16,
          height: size + 16,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Animated.View
          style={{
            width: size,
            height: size,
            transform: [{ rotate }],
          }}
        >
          <Svg viewBox="0 0 64 64" width={size} height={size}>
            <Path
              d="M32 6 C50 5 59 18 57 34 C55 49 43 59 27 57 C12 55 5 42 7 27"
              fill="none"
              stroke="#fa8231"
              strokeWidth={3.6}
              strokeLinecap="round"
            />
            <Path
              d="M24 8 C42 6 56 18 54 36 C52 50 40 58 26 56"
              fill="none"
              stroke="#c8a34b"
              strokeWidth={2}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            right: 2,
            opacity: twinkle,
          }}
        >
          <Svg width={14} height={14} viewBox="0 0 16 16">
            <Path
              d="M8 1 l1.6 4.6 L14 8 l-4.4 1.6 L8 15 l-1.6 -5.4 L2 8 l4.4 -2.4z"
              fill="#c8a34b"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          style={{
            position: "absolute",
            bottom: 2,
            left: 2,
            opacity: twinkle,
          }}
        >
          <Svg width={10} height={10} viewBox="0 0 16 16">
            <Path
              d="M8 1 l1.6 4.6 L14 8 l-4.4 1.6 L8 15 l-1.6 -5.4 L2 8 l4.4 -2.4z"
              fill="#fa8231"
            />
          </Svg>
        </Animated.View>
      </View>

      {label ? (
        <Text
          style={{
            fontSize: 12,
            fontWeight: "600",
            color: "#e8dec8",
            letterSpacing: 0.2,
          }}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}
