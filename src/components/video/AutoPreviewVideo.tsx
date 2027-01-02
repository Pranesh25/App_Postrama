import React, { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";
import { Volume2, VolumeX } from "lucide-react-native";

type AutoPreviewVideoProps = {
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  /** Desktop hover delay in ms before inline autoplay begins (default 2000ms). */
  hoverDelayMs?: number;
  /** Optional aspect ratio string or number (default 16/9). */
  aspectRatio?: number;
  borderRadius?: number;
};

/**
 * Clean YouTube-style video preview card with NO play button overlay:
 * - Desktop web (hover pointer): hovering for 2s starts muted looping autoplay; leaving resets.
 * - Mobile / touch web (no hover pointer): autoplays muted when >= 60% visible in viewport.
 * - Includes a sleek Mute / Unmute toggle pill whenever preview is playing.
 */
export function AutoPreviewVideo({
  thumbnailUrl,
  videoUrl,
  hoverDelayMs = 2000,
  aspectRatio = 16 / 9,
  borderRadius = 16,
}: AutoPreviewVideoProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Clear pending timer on unmount
  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  // Touch / phone viewport autoplay using IntersectionObserver (web only)
  useEffect(() => {
    if (Platform.OS !== "web" || !videoUrl || typeof window === "undefined") return;
    const isTouchViewport =
      window.matchMedia?.("(hover: none)").matches ||
      window.matchMedia?.("(pointer: coarse)").matches;
    if (!isTouchViewport) return;

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsPlaying(entry.isIntersecting && entry.intersectionRatio >= 0.6);
      },
      { threshold: [0, 0.6, 1] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [videoUrl]);

  const handleMouseEnter = () => {
    if (Platform.OS !== "web" || !videoUrl) return;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setIsPlaying(true);
    }, hoverDelayMs);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setIsPlaying(false);
    setIsMuted(true);
  };

  const handleToggleMute = (e: { stopPropagation?: () => void }) => {
    e?.stopPropagation?.();
    setIsMuted((prev) => !prev);
  };

  // Web implementation uses native div events for smooth hover & IntersectionObserver
  if (Platform.OS === "web") {
    return React.createElement(
      "div",
      {
        ref: containerRef,
        onMouseEnter: handleMouseEnter,
        onMouseLeave: handleMouseLeave,
        style: {
          position: "relative",
          width: "100%",
          aspectRatio: String(aspectRatio),
          borderRadius,
          overflow: "hidden",
          backgroundColor: "#131315",
          border: "1.2px solid #2e2c2a",
        },
      },
      isPlaying && videoUrl
        ? React.createElement("video", {
            key: `preview-${videoUrl}`,
            src: videoUrl,
            autoPlay: true,
            loop: true,
            muted: isMuted,
            playsInline: true,
            style: {
              width: "100%",
              height: "100%",
              objectFit: "contain",
              display: "block",
              backgroundColor: "#000000",
            },
          })
        : thumbnailUrl
          ? React.createElement("img", {
              src: thumbnailUrl,
              alt: "",
              loading: "lazy",
              style: {
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              },
            })
          : videoUrl
            ? React.createElement("video", {
                src: videoUrl,
                muted: true,
                preload: "metadata",
                playsInline: true,
                style: {
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                },
              })
            : null,
      // Mute / Unmute toggle only while actively previewing
      isPlaying && videoUrl
        ? React.createElement(
            "button",
            {
              type: "button",
              "aria-label": isMuted ? "Unmute preview" : "Mute preview",
              onClick: (ev: React.MouseEvent) => {
                ev.preventDefault();
                ev.stopPropagation();
                setIsMuted((prev) => !prev);
              },
              style: {
                position: "absolute",
                right: 10,
                bottom: 10,
                width: 30,
                height: 30,
                borderRadius: 15,
                border: "1px solid rgba(255,255,255,0.22)",
                backgroundColor: "rgba(0,0,0,0.72)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                padding: 0,
              },
            },
            isMuted
              ? React.createElement(VolumeX, { size: 15, color: "#ffffff" })
              : React.createElement(Volume2, { size: 15, color: "#fa8231" })
          )
        : null
    );
  }

  // Native fallback (clean thumbnail, zero yellow play overlay)
  return (
    <View
      style={{
        width: "100%",
        aspectRatio,
        borderRadius,
        overflow: "hidden",
        backgroundColor: "#131315",
        borderWidth: 1.2,
        borderColor: "#2e2c2a",
        position: "relative",
      }}
    >
      {thumbnailUrl ? (
        <Image
          source={{ uri: thumbnailUrl }}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
        />
      ) : null}
      {isPlaying ? (
        <Pressable
          onPress={handleToggleMute}
          style={{
            position: "absolute",
            right: 10,
            bottom: 10,
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: "rgba(0,0,0,0.72)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isMuted ? (
            <VolumeX size={15} color="#ffffff" />
          ) : (
            <Volume2 size={15} color="#fa8231" />
          )}
        </Pressable>
      ) : null}
    </View>
  );
}
