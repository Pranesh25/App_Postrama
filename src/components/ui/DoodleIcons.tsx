import React from "react";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

export interface DoodleIconProps {
  color?: string;
  accent?: string;
  size?: number;
  strokeWidth?: number;
}

const WHITE = "#f5f0e6";
const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const PURPLE = "#a855f7";

/**
 * Postrama signature Brush Ink + Mono-line hybrid doodle icons:
 * - Outer silhouette: bold organic brush ink stroke
 * - Inner details: crisp wobbly mono-line stroke
 */

export function DoodleHome({ color = WHITE, size = 22 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* Bold brush roof */}
      <Path
        d="M6.5 22.8 C14.5 15.8 20.8 10.6 24.4 7.6 C28.2 11 34.8 16.4 41.5 22.2"
        stroke={color}
        strokeWidth={4.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Purple heart tucked in roof */}
      <Path
        d="M24 20.2 C22.5 18.4 20.5 16.5 21.8 15 C22.8 13.9 23.7 14.8 24 15.6 C24.3 14.8 25.2 13.9 26.2 15 C27.5 16.5 25.5 18.4 24 20.2 Z"
        fill={PURPLE}
      />
      {/* Mono-line crooked trapezoid walls */}
      <Path
        d="M12.8 22.2 C19.2 21 28.8 20.5 35.4 21.5 L34.2 38 C27 38.6 19.6 38.7 13.8 37.8 Z"
        stroke={color}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      {/* Mono-line door + orange knob */}
      <Path
        d="M20.2 37.9 L21 27.8 C23.2 27.4 25.6 27.5 27.6 27.9 L28.2 37.8"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Ellipse cx={25.7} cy={32.8} rx={1} ry={1.3} fill={ORANGE} />
    </Svg>
  );
}

export function DoodleSearch({ color = WHITE, size = 22 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* Bold brush lens */}
      <Path
        d="M20.5 8.5 C29.5 8 34.5 14.5 33.6 22 C32.6 29.4 26.2 34.4 18.8 33.2 C11.2 32 7.4 24.8 8.6 17.6 C9.6 11.6 14.8 8.8 20.5 8.5 Z"
        stroke={color}
        strokeWidth={3.6}
        strokeLinecap="round"
      />
      {/* Mono-line glint */}
      <Path
        d="M15 16.5 C16.5 14.2 19 13.2 21.5 13.5"
        stroke={GOLD}
        strokeWidth={2}
        strokeLinecap="round"
      />
      {/* Brush handle */}
      <Path
        d="M31.2 31.4 L40 40"
        stroke={ORANGE}
        strokeWidth={4.4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function DoodleSpaces({ color = WHITE, size = 22 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* Primary person (brush head + mono body) */}
      <Path
        d="M17.4 11.4 C21.8 11 24.2 15 23.3 18.8 C22.4 22.6 17.6 23.8 14.6 21.5 C11.6 19.2 12.6 12.1 17.4 11.4 Z"
        stroke={color}
        strokeWidth={3.4}
        strokeLinecap="round"
      />
      <Path
        d="M7.4 39.2 C8 30 13 26.8 18.8 27 C24.6 27.3 28.4 31.2 28.6 39"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      {/* Companion (gold mono-line) */}
      <Path
        d="M32.6 14.8 C36.2 14.6 38 18.2 37 21.4 C36 24.4 31.4 24.5 30 21.6"
        stroke={GOLD}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Path
        d="M30.5 28.2 C36 27.9 40.2 31.6 40.6 38"
        stroke={GOLD}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function DoodleChats({ color = WHITE, size = 22 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* Brush ink speech bubble */}
      <Path
        d="M8.5 12.6 C18 11.2 30.8 11 39.2 13.2 C40.6 19.5 40 25.8 38.6 32 C31.2 33 25.2 33.2 19.6 32.6 L10.2 39.4 L11.4 32 C8.8 31.4 7.6 30.4 7.8 24.4 C8 19.8 7.8 15.8 8.5 12.6 Z"
        stroke={color}
        strokeWidth={3.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Mono-line dots inside */}
      <Circle cx={17.5} cy={22.2} r={1.8} fill={ORANGE} />
      <Circle cx={24} cy={22.2} r={1.8} fill={ORANGE} />
      <Circle cx={30.5} cy={22.2} r={1.8} fill={ORANGE} />
    </Svg>
  );
}

export function DoodleProfile({ color = WHITE, size = 22 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* Brush head */}
      <Path
        d="M24.2 9.4 C30.6 9 33.6 14.2 32.6 19.4 C31.6 24.4 26.6 26.8 21.8 25.6 C17 24.4 15.2 19.2 16.8 14.4 C18 11 20.8 9.7 24.2 9.4 Z"
        stroke={color}
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      {/* Mono-line shoulders */}
      <Path
        d="M10 40 C10.8 31.6 16.8 28.4 24.2 28.8 C32 29.2 37.2 32.6 38 39.8"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      {/* Tiny gold spark accent */}
      <Path d="M31 11 L33.5 7.5" stroke={GOLD} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleBlog({ color = WHITE, accent = ORANGE, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M7.2 5.5 C12.8 4.8 18.8 4.9 24.4 5.8 C25 13 24.8 20.4 24.1 26.6 C18.4 27.3 12.6 27.1 7.4 26.4 C6.8 19.2 6.8 12.2 7.2 5.5 Z" stroke={color} strokeWidth={2.6} strokeLinejoin="round" />
      <Path d="M11 11.5 H20.8 M11 16 H20.5 M11 20.5 H16.5" stroke={accent} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleJournal({ color = WHITE, accent = GOLD, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M6.8 7.5 C10.4 6.1 13.8 6.4 16 8.2 C18.4 6.4 21.8 6.1 25.4 7.5 C25.9 13.8 25.7 19.5 25.1 25.2 C21.6 23.8 18.2 24.1 16 25.8 C13.8 24.1 10.4 23.8 6.9 25.2 C6.3 19.5 6.3 13.8 6.8 7.5 Z" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M16 8.2 V25.8" stroke={accent} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleLive({ color = WHITE, accent = "#ef4444", size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Circle cx={16} cy={16} r={3.4} fill={accent} stroke={color} strokeWidth={1.5} />
      <Path d="M10.4 10.4 C7.2 13.6 7.2 18.4 10.4 21.6 M21.6 10.4 C24.8 13.6 24.8 18.4 21.6 21.6" stroke={color} strokeWidth={2.1} strokeLinecap="round" />
      <Path d="M6.4 6.6 C1.5 11.8 1.5 20.2 6.4 25.4 M25.6 6.6 C30.5 11.8 30.5 20.2 25.6 25.4" stroke={accent} strokeWidth={1.8} strokeDasharray="5 3" strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleVideos({ color = WHITE, accent = ORANGE, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M4.8 9.2 C11.8 8.3 20.5 8.5 27.1 9.5 C27.8 14.2 27.6 18.8 26.8 23.4 C20 24.2 11.8 24 5.2 23.1 C4.4 18.5 4.4 13.8 4.8 9.2 Z" stroke={color} strokeWidth={2.6} strokeLinejoin="round" />
      <Path d="M13.2 12.4 L20.8 16 L13.4 19.8 Z" stroke={accent} strokeWidth={2} fill={accent} fillOpacity={0.28} strokeLinejoin="round" />
    </Svg>
  );
}

export function DoodleReels({ color = WHITE, accent = GOLD, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M8.8 4.8 C13.8 4.2 18.8 4.3 23.4 5 C24 12 23.8 19.8 23.1 26.8 C18.1 27.4 13.1 27.2 8.5 26.6 C7.9 19.6 8 11.8 8.8 4.8 Z" stroke={color} strokeWidth={2.6} strokeLinejoin="round" />
      <Path d="M13.2 12 L19.6 16 L13.3 20 Z" stroke={accent} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M10.8 9 L13.2 5.2 M17.2 9 L19.5 5.2" stroke={ORANGE} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleTrending({ color = WHITE, accent = ORANGE, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M16.5 4.8 C19.8 9.2 24.2 12.2 23.6 19.2 C23 24.6 19.4 27.1 15.8 27 C11.4 26.9 8.1 23.8 8.3 18.6 C8.5 14.2 11.4 12.2 12.4 10.2 C12.8 12.6 13.6 13.8 14.8 13.6 C14.6 10 15.1 7.2 16.5 4.8 Z" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M15.8 26.5 C13.6 25.4 12.8 23.2 13.8 20.8 C14.8 18.6 16.8 18.2 17.6 16.6" stroke={accent} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleCompete({ color = WHITE, accent = GOLD, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M10.2 6.2 H21.8 C21.5 14.4 19.4 18.8 16 18.8 C12.6 18.8 10.5 14.4 10.2 6.2 Z" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M10 8.5 H6.4 C6.5 12.8 8 14.8 11 14.8 M22 8.5 H25.6 C25.5 12.8 24 14.8 21 14.8" stroke={accent} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M16 18.8 V24.8 M11.5 25.8 H20.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleLeaders({ color = WHITE, accent = ORANGE, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M5.5 25.8 H26.5" stroke={color} strokeWidth={2.3} strokeLinecap="round" />
      <Rect x={7.2} y={16.2} width={5.2} height={9.3} stroke={color} strokeWidth={1.9} />
      <Rect x={13.5} y={9.5} width={5.2} height={16} stroke={accent} strokeWidth={2.2} />
      <Rect x={19.8} y={19} width={5} height={6.5} stroke={GOLD} strokeWidth={1.9} />
    </Svg>
  );
}

export function DoodleBadges({ color = WHITE, accent = PURPLE, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M16 5.2 C20.8 5.2 23.6 8.2 23.4 12.6 C23.2 17 19.8 19.8 16 19.8 C12.2 19.8 8.8 17 8.6 12.6 C8.4 8.2 11.2 5.2 16 5.2 Z" stroke={color} strokeWidth={2.5} />
      <Path d="M12.2 18.8 L10.2 26.8 L16 23.8 L21.8 26.8 L19.8 18.8" stroke={accent} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export function DoodleItch({ color = WHITE, accent = "#10b981", size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path d="M16 5.5 C20.8 5.6 23.6 9.1 23 13.4 C22.5 16.8 20.1 18.4 19.6 21.2 H12.4 C11.9 18.4 9.5 16.8 9 13.4 C8.4 9.1 11.2 5.6 16 5.5 Z" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M13 24.4 H19 M14 27 H18" stroke={accent} strokeWidth={2} strokeLinecap="round" />
      <Path d="M16 2 V3.4 M5 12 H6.4 M25.6 12 H27" stroke={GOLD} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function DoodleSettings({ color = WHITE, accent = ORANGE, size = 16 }: DoodleIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Circle cx={16} cy={16} r={4.5} stroke={accent} strokeWidth={2.1} />
      <Path
        d="M16 5.2 L17.6 8.2 L21 7.6 L21.4 11 L24.6 12.2 L23.4 15.6 L26 17.8 L23.6 20.4 L24.2 23.6 L20.8 24.2 L19 26.8 L16 25.2 L13 26.8 L11.2 24.2 L7.8 23.6 L8.4 20.4 L6 17.8 L8.6 15.6 L7.4 12.2 L10.6 11 L11 7.6 L14.4 8.2 Z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
