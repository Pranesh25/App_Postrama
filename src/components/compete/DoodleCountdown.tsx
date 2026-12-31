import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";

interface DoodleCountdownProps {
  startDate: string;
  endDate: string;
  startsAt?: string | null;
  endsAt?: string | null;
}

function parseStartMs(startDate: string, startsAt?: string | null): number {
  if (startsAt) {
    const t = new Date(startsAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  const t = new Date(`${startDate.slice(0, 10)}T00:00:00`).getTime();
  return Number.isNaN(t) ? Date.now() : t;
}

function parseEndMs(endDate: string, endsAt?: string | null): number {
  if (endsAt) {
    const t = new Date(endsAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  // Default end-of-day so contests remain live through their final date
  const t = new Date(`${endDate.slice(0, 10)}T23:59:59`).getTime();
  return Number.isNaN(t) ? Date.now() : t;
}

function splitTime(diffMs: number) {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const min = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  return {
    days: String(days).padStart(2, "0"),
    hrs: String(hrs).padStart(2, "0"),
    min: String(min).padStart(2, "0"),
    sec: String(sec).padStart(2, "0"),
  };
}

const BOX_TILTS = ["-1.8deg", "1.4deg", "-1.2deg", "1.8deg"];

export function DoodleCountdown({
  startDate,
  endDate,
  startsAt,
  endsAt,
}: DoodleCountdownProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const startMs = parseStartMs(startDate, startsAt);
  const endMs = parseEndMs(endDate, endsAt);

  const isUpcoming = now < startMs;
  const isEnded = now >= endMs;
  const targetMs = isUpcoming ? startMs : endMs;
  const remainingMs = Math.max(0, targetMs - now);
  const isUrgent = !isUpcoming && !isEnded && remainingMs < 24 * 60 * 60 * 1000;

  if (isEnded) {
    return (
      <View
        style={{
          alignSelf: "flex-start",
          borderRadius: 10,
          borderWidth: 1.5,
          borderStyle: "dashed",
          borderColor: "#4b463f",
          backgroundColor: "#0a0a0b",
          paddingHorizontal: 12,
          paddingVertical: 6,
          transform: [{ rotate: "-1deg" }],
        }}
      >
        <Text style={{ fontSize: 11, fontWeight: "900", color: GOLD, letterSpacing: 1 }}>
          TIME&apos;S UP · JUDGING SOON
        </Text>
      </View>
    );
  }

  const accent = isUpcoming ? GOLD : isUrgent ? "#ef4444" : ORANGE;
  const label = isUpcoming ? "STARTS IN" : isUrgent ? "FINAL HOURS" : "ENDS IN";
  const parts = splitTime(remainingMs);
  const units = [
    { key: "DAYS", value: parts.days },
    { key: "HRS", value: parts.hrs },
    { key: "MIN", value: parts.min },
    { key: "SEC", value: parts.sec },
  ];

  return (
    <View
      style={{
        backgroundColor: "#0a0a0b",
        borderRadius: 14,
        borderWidth: 1.4,
        borderStyle: "dashed",
        borderColor: accent,
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 8,
        alignSelf: "flex-start",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: accent,
          }}
        />
        <Text
          style={{
            fontSize: 10,
            fontWeight: "900",
            color: accent,
            letterSpacing: 1.4,
          }}
        >
          {label}
        </Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {units.map((u, idx) => (
          <React.Fragment key={u.key}>
            <View
              style={{
                minWidth: 46,
                backgroundColor: "#151518",
                borderWidth: 1.3,
                borderColor: idx === 3 ? accent : "#35322e",
                borderTopLeftRadius: idx % 2 === 0 ? 11 : 7,
                borderTopRightRadius: idx % 2 === 0 ? 7 : 11,
                borderBottomLeftRadius: idx % 2 === 0 ? 8 : 12,
                borderBottomRightRadius: idx % 2 === 0 ? 12 : 8,
                paddingVertical: 6,
                paddingHorizontal: 6,
                alignItems: "center",
                transform: [{ rotate: BOX_TILTS[idx] ?? "0deg" }],
              }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "900",
                  color: idx === 3 ? accent : TEXT,
                  fontVariant: ["tabular-nums"],
                  lineHeight: 20,
                }}
              >
                {u.value}
              </Text>
              <Text
                style={{
                  fontSize: 8.5,
                  fontWeight: "800",
                  color: "#8f8980",
                  letterSpacing: 0.7,
                  marginTop: 1,
                }}
              >
                {u.key}
              </Text>
            </View>
            {idx < units.length - 1 ? (
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "900",
                  color: accent,
                  marginTop: -6,
                }}
              >
                :
              </Text>
            ) : null}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}
