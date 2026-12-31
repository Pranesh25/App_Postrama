import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Trophy } from "lucide-react-native";

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";

export interface ActiveFeedCompetition {
  id: string;
  title: string;
  hashtags: string[] | null;
  prize_minor?: number | null;
  start_date?: string | null;
  end_date: string;
  starts_at?: string | null;
  ends_at?: string | null;
}

function getEndMs(c: ActiveFeedCompetition): number {
  if (c.ends_at) {
    const t = new Date(c.ends_at).getTime();
    if (!Number.isNaN(t)) return t;
  }
  const t = new Date(`${c.end_date.slice(0, 10)}T23:59:59`).getTime();
  return Number.isNaN(t) ? Date.now() : t;
}

function getStartMs(c: ActiveFeedCompetition): number {
  if (c.starts_at) {
    const t = new Date(c.starts_at).getTime();
    if (!Number.isNaN(t)) return t;
  }
  if (c.start_date) {
    const t = new Date(`${c.start_date.slice(0, 10)}T00:00:00`).getTime();
    if (!Number.isNaN(t)) return t;
  }
  return 0;
}

function formatPrize(minor?: number | null): string {
  if (!minor) return "FREE ENTRY";
  return `INR ${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function FeedCompeteTicket({
  competition,
}: {
  competition: ActiveFeedCompetition;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const startMs = getStartMs(competition);
  const endMs = getEndMs(competition);
  const isUpcoming = startMs > now;
  const remainingMs = Math.max(0, (isUpcoming ? startMs : endMs) - now);
  const totalSec = Math.floor(remainingMs / 1000);
  const d = String(Math.floor(totalSec / 86400)).padStart(2, "0");
  const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  const isUrgent = !isUpcoming && remainingMs < 24 * 60 * 60 * 1000;
  const accent = isUpcoming ? GOLD : isUrgent ? "#ef4444" : ORANGE;

  return (
    <View
      style={{
        width: "100%",
        maxWidth: 620,
        alignSelf: "center",
        paddingHorizontal: 14,
        paddingTop: 2,
        paddingBottom: 6,
      }}
    >
      <Pressable
        onPress={() => router.push("/compete")}
        style={({ pressed }) => [
          {
            backgroundColor: "#14100d",
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: accent,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 11,
            gap: 8,
            overflow: "hidden",
          },
          pressed && { opacity: 0.85 },
        ]}
      >
        {/* Top Row: LIVE CONTEST + tilted Prize Stamp */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Trophy size={13} color={accent} />
            <Text
              style={{
                fontSize: 10.5,
                fontWeight: "900",
                color: accent,
                letterSpacing: 1.2,
              }}
            >
              {isUpcoming ? "UPCOMING CONTEST" : isUrgent ? "FINAL HOURS" : "LIVE CONTEST"}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: GOLD,
              borderRadius: 6,
              paddingHorizontal: 8,
              paddingVertical: 2.5,
              transform: [{ rotate: "-1.5deg" }],
            }}
          >
            <Text style={{ fontSize: 10.5, fontWeight: "900", color: "#000000" }}>
              {formatPrize(competition.prize_minor)}
            </Text>
          </View>
        </View>

        {/* Title */}
        <Text
          numberOfLines={1}
          style={{ fontSize: 16, fontWeight: "900", color: TEXT }}
        >
          {competition.title}
        </Text>

        {/* Bottom Row: Mini Doodled Countdown + Enter Free pill */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {[
              { val: d, unit: "d" },
              { val: h, unit: "h" },
              { val: m, unit: "m" },
              { val: s, unit: "s" },
            ].map((part, idx) => (
              <React.Fragment key={part.unit}>
                <View
                  style={{
                    backgroundColor: "#09090b",
                    borderWidth: 1.1,
                    borderColor: idx === 3 ? accent : "#35322e",
                    borderRadius: 7,
                    paddingHorizontal: 6,
                    paddingVertical: 3,
                    transform: [{ rotate: idx % 2 === 0 ? "-1deg" : "1deg" }],
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: "900",
                      color: idx === 3 ? accent : TEXT,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {part.val}
                    <Text style={{ color: "#8f8980", fontSize: 9.5 }}>
                      {part.unit}
                    </Text>
                  </Text>
                </View>
                {idx < 3 ? (
                  <Text style={{ fontSize: 11, fontWeight: "900", color: accent }}>
                    :
                  </Text>
                ) : null}
              </React.Fragment>
            ))}
          </View>

          <View
            style={{
              backgroundColor: ORANGE,
              borderRadius: 999,
              paddingHorizontal: 13,
              paddingVertical: 6,
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: "900", color: "#000000" }}>
              Enter Free →
            </Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}
