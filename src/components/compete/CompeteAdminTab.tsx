import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { sbGetProfilesByIds } from "@/lib/data/supabaseAdapter";

const ORANGE = "#fa8231";
const GOLD = "#c8a34b";
const TEXT = "#f5f0e6";
const MUTED = "#9e9890";
const TYPES = ["Video", "Post", "Blog", "Live", "Clips", "General"];

export interface AdminCompetitionRow {
  id: string;
  title: string;
  description: string;
  competition_type: string;
  hashtags: string[];
  prize_minor: number;
  prize_breakdown?: string | null;
  start_date: string;
  end_date: string;
  starts_at?: string | null;
  ends_at?: string | null;
  rules?: string | null;
  published_at: string | null;
  is_draft?: boolean;
  created_at: string;
}

interface ParticipantView {
  id: string;
  user_id: string;
  disqualified: boolean;
  agreed_at: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

interface SubmissionPostView {
  id: string;
  title: string | null;
  content: string;
  likes_count: number;
  comments_count: number;
  view_count: number;
  user_id: string;
  username: string;
  display_name: string;
  created_at: string;
}

function toDatePart(value: string): string {
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const d = new Date(value);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function toIsoOrNull(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes("T") ? trimmed : `${trimmed}T00:00:00Z`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function formatInputDate(isoOrDate?: string | null): string {
  if (!isoOrDate) return "";
  return isoOrDate.slice(0, 10);
}

export function CompeteAdminTab() {
  const queryClient = useQueryClient();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [compType, setCompType] = useState("Video");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [prizeInr, setPrizeInr] = useState("");
  const [prizeBreakdown, setPrizeBreakdown] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [rules, setRules] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [publishSummary, setPublishSummary] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const startDateInputRef = useRef<HTMLInputElement | null>(null);
  const endDateInputRef = useRef<HTMLInputElement | null>(null);

  const openDatePicker = (ref: React.RefObject<HTMLInputElement | null>) => {
    const el = ref.current;
    if (!el) return;
    if (typeof (el as any).showPicker === "function") {
      try {
        (el as any).showPicker();
        return;
      } catch {
        // Fallback to focus
      }
    }
    el.focus();
  };

  const renderDateField = (
    label: string,
    value: string,
    onChange: (next: string) => void,
    inputRef: React.RefObject<HTMLInputElement | null>
  ) => (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={{ fontSize: 11, fontWeight: "700", color: MUTED }}>
        {label}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: "#0a0a0b",
          borderWidth: 1.2,
          borderColor: "#2e2c2a",
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: Platform.OS === "web" ? 8 : 10,
        }}
      >
        {Platform.OS === "web" ? (
          React.createElement("input", {
            ref: inputRef,
            type: "date",
            value,
            onChange: (e: any) => onChange(e.target.value),
            style: {
              flex: 1,
              width: "100%",
              background: "transparent",
              border: "none",
              outline: "none",
              color: "#f5f0e6",
              fontSize: 16,
              fontFamily: "inherit",
              colorScheme: "dark",
              padding: 0,
              cursor: "pointer",
            },
          })
        ) : (
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#6e6a64"
            style={{
              flex: 1,
              color: "#f5f0e6",
              fontSize: 16,
              padding: 0,
            }}
          />
        )}
        <Pressable
          accessibilityLabel={`Pick ${label}`}
          onPress={() => openDatePicker(inputRef)}
          hitSlop={6}
        >
          <Calendar size={16} color={ORANGE} />
        </Pressable>
      </View>
    </View>
  );

  const { data: competitions = [], isLoading } = useQuery({
    queryKey: ["compete-admin-list"],
    queryFn: async () => {
      if (!supabase) return [] as AdminCompetitionRow[];
      const { data, error } = await (supabase as any)
        .from("competitions")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as AdminCompetitionRow[];
    },
  });

  const selectedContest = useMemo(
    () => competitions.find((c) => c.id === selectedId) ?? competitions[0] ?? null,
    [competitions, selectedId]
  );

  const { data: participants = [], isLoading: loadingParticipants } = useQuery({
    queryKey: ["compete-admin-participants", selectedContest?.id],
    queryFn: async () => {
      if (!supabase || !selectedContest) return [] as ParticipantView[];
      const { data, error } = await supabase
        .from("competition_participants")
        .select("id, user_id, disqualified, agreed_at")
        .eq("competition_id", selectedContest.id)
        .order("agreed_at", { ascending: false });
      if (error) throw error;
      const rows = data ?? [];
      const profiles = await sbGetProfilesByIds(rows.map((r) => r.user_id));
      return rows.map((r) => ({
        ...r,
        username: profiles[r.user_id]?.username ?? "member",
        display_name: profiles[r.user_id]?.display_name ?? "Member",
        avatar_url: profiles[r.user_id]?.avatar_url ?? null,
      }));
    },
    enabled: Boolean(selectedContest?.id),
  });

  const { data: submissions = [], isLoading: loadingSubs } = useQuery({
    queryKey: [
      "compete-admin-submissions",
      selectedContest?.id,
      selectedContest?.hashtags?.join(","),
    ],
    queryFn: async () => {
      if (!supabase || !selectedContest) return [] as SubmissionPostView[];
      const tags = (selectedContest.hashtags ?? [])
        .map((t) => t.replace(/^#/, "").trim())
        .filter(Boolean);
      if (tags.length === 0) return [] as SubmissionPostView[];

      const orFilter = tags
        .map((t) => `content.ilike.%#${t}%,title.ilike.%#${t}%`)
        .join(",");
      const { data, error } = await supabase
        .from("posts")
        .select("id, user_id, title, content, view_count, created_at")
        .or(orFilter)
        .order("view_count", { ascending: false })
        .limit(30);
      if (error) throw error;
      const rows = data ?? [];
      if (rows.length === 0) return [] as SubmissionPostView[];

      const postIds = rows.map((r) => r.id);
      const [profiles, likesRes, commentsRes] = await Promise.all([
        sbGetProfilesByIds(rows.map((r) => r.user_id)),
        supabase.from("likes").select("post_id").in("post_id", postIds),
        supabase.from("comments").select("post_id").in("post_id", postIds),
      ]);

      const likeMap: Record<string, number> = {};
      for (const l of likesRes.data ?? []) {
        likeMap[l.post_id] = (likeMap[l.post_id] ?? 0) + 1;
      }
      const commentMap: Record<string, number> = {};
      for (const cm of commentsRes.data ?? []) {
        commentMap[cm.post_id] = (commentMap[cm.post_id] ?? 0) + 1;
      }

      return rows
        .map((r) => ({
          id: r.id,
          user_id: r.user_id,
          title: r.title,
          content: r.content,
          likes_count: likeMap[r.id] ?? 0,
          comments_count: commentMap[r.id] ?? 0,
          view_count: r.view_count ?? 0,
          created_at: r.created_at,
          username: profiles[r.user_id]?.username ?? "creator",
          display_name: profiles[r.user_id]?.display_name ?? "Creator",
        }))
        .sort((a, b) => b.likes_count - a.likes_count || b.view_count - a.view_count);
    },
    enabled: Boolean(selectedContest?.id),
  });

  const activeCount = competitions.filter((c) => !c.is_draft && !c.published_at).length;
  const draftCount = competitions.filter((c) => c.is_draft).length;
  const resultsCount = competitions.filter((c) => Boolean(c.published_at)).length;

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setCompType("Video");
    setStartDate(new Date().toISOString().slice(0, 10));
    const d = new Date();
    d.setDate(d.getDate() + 7);
    setEndDate(d.toISOString().slice(0, 10));
    setPrizeInr("");
    setPrizeBreakdown("");
    setHashtags("");
    setRules("");
  };

  const loadIntoForm = (c: AdminCompetitionRow) => {
    setEditingId(c.id);
    setTitle(c.title);
    setDescription(c.description || "");
    setCompType(c.competition_type || "General");
    setStartDate(formatInputDate(c.start_date));
    setEndDate(formatInputDate(c.end_date));
    setPrizeInr(c.prize_minor ? String(c.prize_minor / 100) : "");
    setPrizeBreakdown(c.prize_breakdown || "");
    setHashtags((c.hashtags ?? []).map((h) => `#${h.replace(/^#/, "")}`).join(", "));
    setRules(c.rules || "");
    setNotice(null);
  };

  const handleSave = async (asDraft: boolean) => {
    if (!supabase) return;
    if (!title.trim()) {
      setNotice({ kind: "err", text: "Please enter a competition title." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const parsedPrize = Number(prizeInr.replace(/[^\d.]/g, ""));
      const prizeMinor = Number.isFinite(parsedPrize) && parsedPrize > 0 ? Math.round(parsedPrize * 100) : 0;
      const cleanTags = hashtags
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#/, "").trim())
        .filter(Boolean);

      const payload = {
        title: title.trim(),
        description: description.trim(),
        competition_type: compType,
        hashtags: cleanTags,
        prize_minor: prizeMinor,
        prize_breakdown: prizeBreakdown.trim() || null,
        start_date: toDatePart(startDate),
        end_date: toDatePart(endDate),
        starts_at: toIsoOrNull(startDate),
        ends_at: toIsoOrNull(endDate),
        rules: rules.trim() || null,
        is_draft: asDraft,
      };

      if (editingId) {
        const { error } = await (supabase as any)
          .from("competitions")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        setNotice({
          kind: "ok",
          text: asDraft ? "Draft updated." : "Competition updated live.",
        });
      } else {
        const { data, error } = await (supabase as any)
          .from("competitions")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw error;
        if (data?.id) setSelectedId(data.id);
        setNotice({
          kind: "ok",
          text: asDraft ? "Saved as draft." : "Competition published live!",
        });
      }

      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["compete-admin-list"] });
      await queryClient.invalidateQueries({ queryKey: ["competitions-list"] });
    } catch (e: any) {
      setNotice({ kind: "err", text: e?.message || "Could not save competition." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    const { error } = await (supabase as any).from("competitions").delete().eq("id", id);
    if (error) {
      setNotice({ kind: "err", text: error.message });
      return;
    }
    if (editingId === id) resetForm();
    if (selectedId === id) setSelectedId(null);
    setNotice({ kind: "ok", text: "Competition deleted." });
    await queryClient.invalidateQueries({ queryKey: ["compete-admin-list"] });
    await queryClient.invalidateQueries({ queryKey: ["competitions-list"] });
  };

  const handleToggleDisqualify = async (p: ParticipantView) => {
    if (!supabase) return;
    await supabase
      .from("competition_participants")
      .update({ disqualified: !p.disqualified })
      .eq("id", p.id);
    await queryClient.invalidateQueries({
      queryKey: ["compete-admin-participants", selectedContest?.id],
    });
  };

  const handlePublishWinners = async () => {
    if (!supabase || !selectedContest) return;
    setPublishing(true);
    try {
      const ranking = submissions.slice(0, 10).map((s, idx) => ({
        name: `@${s.username}`,
        title: s.title || s.content.slice(0, 60),
        likes: s.likes_count,
        comments: s.comments_count,
        winner: idx === 0,
      }));
      const now = new Date().toISOString();

      await supabase.from("competition_results").insert({
        competition_id: selectedContest.id,
        summary: publishSummary.trim() || `Official winners for ${selectedContest.title}.`,
        ranking,
        published_at: now,
      });

      await (supabase as any)
        .from("competitions")
        .update({ published_at: now, is_draft: false })
        .eq("id", selectedContest.id);

      setPublishModalOpen(false);
      setPublishSummary("");
      setNotice({ kind: "ok", text: "Winners published to Weekly results!" });
      await queryClient.invalidateQueries({ queryKey: ["compete-admin-list"] });
      await queryClient.invalidateQueries({ queryKey: ["competitions-list"] });
      await queryClient.invalidateQueries({ queryKey: ["competition-results"] });
    } catch (e: any) {
      setNotice({ kind: "err", text: e?.message || "Failed to publish winners." });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <View style={{ gap: 18 }}>
      {/* KPI strip */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {[
          { label: "Active", value: activeCount, color: ORANGE },
          { label: "Drafts", value: draftCount, color: GOLD },
          { label: "Published", value: resultsCount, color: "#4ade80" },
          { label: "Participants", value: participants.length, color: TEXT },
        ].map((kpi) => (
          <View
            key={kpi.label}
            style={{
              flex: 1,
              minWidth: 110,
              backgroundColor: "#131315",
              borderWidth: 1.2,
              borderColor: "#2e2c2a",
              borderRadius: 14,
              padding: 12,
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: "700", color: MUTED }}>
              {kpi.label}
            </Text>
            <Text style={{ fontSize: 22, fontWeight: "900", color: kpi.color, marginTop: 2 }}>
              {kpi.value}
            </Text>
          </View>
        ))}
      </View>

      {notice ? (
        <View
          style={{
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 9,
            backgroundColor:
              notice.kind === "ok" ? "rgba(34,197,94,0.14)" : "rgba(239,68,68,0.14)",
            borderWidth: 1,
            borderColor: notice.kind === "ok" ? "#22c55e" : "#ef4444",
          }}
        >
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: "700",
              color: notice.kind === "ok" ? "#86efac" : "#fca5a5",
            }}
          >
            {notice.text}
          </Text>
        </View>
      ) : null}

      {/* Create / Edit Competition Studio */}
      <View
        style={{
          backgroundColor: "#131315",
          borderWidth: 1.3,
          borderColor: "rgba(200,163,75,0.45)",
          borderRadius: 18,
          padding: 16,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View>
            <Text style={{ fontSize: 10.5, fontWeight: "800", color: GOLD, letterSpacing: 1 }}>
              {editingId ? "EDITING COMPETITION" : "CREATE COMPETITION"}
            </Text>
            <Text style={{ fontSize: 18, fontWeight: "900", color: TEXT, marginTop: 2 }}>
              {editingId ? "Update Contest Details" : "Launch a New Contest"}
            </Text>
          </View>
          {editingId ? (
            <Pressable
              onPress={resetForm}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: "#0a0a0b",
                borderWidth: 1,
                borderColor: "#2e2c2a",
              }}
            >
              <X size={13} color={MUTED} />
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: MUTED }}>Cancel</Text>
            </Pressable>
          ) : null}
        </View>

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Competition title (e.g. 60-Second Story Challenge)"
          placeholderTextColor="#6e6a64"
          style={inputStyle}
        />

        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Short description — tell creators what to make"
          placeholderTextColor="#6e6a64"
          multiline
          style={[inputStyle, { minHeight: 68, textAlignVertical: "top" }]}
        />

        {/* Type chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {TYPES.map((t) => {
              const active = compType === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setCompType(t)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: active ? ORANGE : "#0a0a0b",
                    borderWidth: 1,
                    borderColor: active ? ORANGE : "#2e2c2a",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "800",
                      color: active ? "#000000" : MUTED,
                    }}
                  >
                    {t}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* Dates */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {renderDateField("Start date", startDate, setStartDate, startDateInputRef)}
          {renderDateField("End date", endDate, setEndDate, endDateInputRef)}
        </View>

        {/* Prize & Hashtags */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: MUTED }}>
              Prize Pool (INR)
            </Text>
            <TextInput
              value={prizeInr}
              onChangeText={setPrizeInr}
              placeholder="5000"
              keyboardType="numeric"
              placeholderTextColor="#6e6a64"
              style={inputStyle}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: MUTED }}>
              Hashtags
            </Text>
            <TextInput
              value={hashtags}
              onChangeText={setHashtags}
              placeholder="#Story60, #Postrama"
              placeholderTextColor="#6e6a64"
              style={inputStyle}
            />
          </View>
        </View>

        <TextInput
          value={prizeBreakdown}
          onChangeText={setPrizeBreakdown}
          placeholder="Prize breakdown (e.g. 1st: INR 3,000 | 2nd: INR 1,500 | 3rd: INR 500)"
          placeholderTextColor="#6e6a64"
          style={inputStyle}
        />

        <TextInput
          value={rules}
          onChangeText={setRules}
          placeholder={"Rules (one per line)\nMust be original content\nNo spam or stolen clips"}
          placeholderTextColor="#6e6a64"
          multiline
          style={[inputStyle, { minHeight: 82, textAlignVertical: "top" }]}
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, paddingTop: 2 }}>
          <Pressable
            disabled={saving}
            onPress={() => void handleSave(false)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: ORANGE,
              borderRadius: 999,
              paddingHorizontal: 18,
              paddingVertical: 10,
            }}
          >
            <Plus size={15} color="#000" />
            <Text style={{ fontSize: 13, fontWeight: "900", color: "#000" }}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Publish Competition"}
            </Text>
          </Pressable>
          <Pressable
            disabled={saving}
            onPress={() => void handleSave(true)}
            style={{
              borderRadius: 999,
              backgroundColor: "#0a0a0b",
              borderWidth: 1.2,
              borderColor: "#2e2c2a",
              paddingHorizontal: 16,
              paddingVertical: 10,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "800", color: TEXT }}>
              Save as Draft
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Competitions List */}
      <View style={{ gap: 10 }}>
        <Text style={{ fontSize: 11, fontWeight: "800", color: GOLD, letterSpacing: 1 }}>
          ALL COMPETITIONS ({competitions.length})
        </Text>

        {isLoading ? (
          <ActivityIndicator color={ORANGE} style={{ paddingVertical: 20 }} />
        ) : competitions.length === 0 ? (
          <Text style={{ fontSize: 13, color: MUTED }}>No competitions yet — create your first one above.</Text>
        ) : (
          competitions.map((c) => {
            const selected = selectedContest?.id === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedId(c.id)}
                style={{
                  backgroundColor: "#131315",
                  borderWidth: 1.3,
                  borderColor: selected ? ORANGE : "#2e2c2a",
                  borderRadius: 14,
                  padding: 14,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "900", color: TEXT }}>
                      {c.title}
                    </Text>
                    <View
                      style={{
                        borderRadius: 999,
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        backgroundColor: c.published_at
                          ? "rgba(34,197,94,0.16)"
                          : c.is_draft
                          ? "rgba(200,163,75,0.16)"
                          : "rgba(250,130,49,0.18)",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 9.5,
                          fontWeight: "900",
                          color: c.published_at ? "#4ade80" : c.is_draft ? GOLD : ORANGE,
                        }}
                      >
                        {c.published_at ? "RESULTS" : c.is_draft ? "DRAFT" : "LIVE"}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Pressable
                      onPress={() => loadIntoForm(c)}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: "#0a0a0b",
                        borderWidth: 1,
                        borderColor: "#2e2c2a",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Edit3 size={13} color={TEXT} />
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDelete(c.id)}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: "rgba(239,68,68,0.14)",
                        borderWidth: 1,
                        borderColor: "rgba(239,68,68,0.4)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Trash2 size={13} color="#fca5a5" />
                    </Pressable>
                  </View>
                </View>

                <Text style={{ fontSize: 12, color: MUTED }}>
                  {c.competition_type} · {c.start_date} → {c.end_date} ·{" "}
                  {c.prize_minor ? `INR ${(c.prize_minor / 100).toLocaleString("en-IN")}` : "Free"}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>

      {/* Tracker for Selected Competition */}
      {selectedContest ? (
        <View
          style={{
            backgroundColor: "#131315",
            borderWidth: 1.2,
            borderColor: "#2e2c2a",
            borderRadius: 18,
            padding: 16,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <View style={{ gap: 2, flex: 1 }}>
              <Text style={{ fontSize: 10.5, fontWeight: "800", color: ORANGE, letterSpacing: 0.9 }}>
                TRACKER · {selectedContest.title.toUpperCase()}
              </Text>
              <Text style={{ fontSize: 13, color: MUTED }}>
                {participants.length} joined · {submissions.length} hashtag entries
              </Text>
            </View>
            {!selectedContest.published_at ? (
              <Pressable
                onPress={() => setPublishModalOpen(true)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: "#22c55e",
                  borderRadius: 999,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                }}
              >
                <Trophy size={13} color="#000" />
                <Text style={{ fontSize: 12, fontWeight: "900", color: "#000" }}>
                  Publish Winners
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Hashtag Submissions */}
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: "800", color: TEXT }}>
              SUBMISSIONS ({submissions.length})
            </Text>
            {loadingSubs ? (
              <ActivityIndicator color={ORANGE} />
            ) : submissions.length === 0 ? (
              <Text style={{ fontSize: 12.5, color: MUTED }}>
                No posts match this contest&apos;s hashtags yet.
              </Text>
            ) : (
              submissions.map((s, idx) => (
                <View
                  key={s.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: "#0a0a0b",
                    borderWidth: 1,
                    borderColor: "#242321",
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    gap: 10,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "900", color: idx === 0 ? GOLD : MUTED }}>
                    #{idx + 1}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "800", color: TEXT }}>
                      @{s.username} · {s.title || s.content.slice(0, 40)}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: MUTED }}>
                      {s.likes_count} likes · {s.comments_count} comments · {s.view_count} views
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Joined Participants */}
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Users size={13} color={MUTED} />
              <Text style={{ fontSize: 11, fontWeight: "800", color: TEXT }}>
                JOINED PARTICIPANTS ({participants.length})
              </Text>
            </View>
            {loadingParticipants ? (
              <ActivityIndicator color={ORANGE} />
            ) : participants.length === 0 ? (
              <Text style={{ fontSize: 12.5, color: MUTED }}>No users have joined yet.</Text>
            ) : (
              participants.map((p) => (
                <View
                  key={p.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: "#0a0a0b",
                    borderWidth: 1,
                    borderColor: "#242321",
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                    <Avatar sizePx={30} src={p.avatar_url} fallback={p.display_name} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "800", color: TEXT }}>
                        {p.display_name}
                      </Text>
                      <Text style={{ fontSize: 11, color: p.disqualified ? "#fca5a5" : MUTED }}>
                        @{p.username} {p.disqualified ? "· Disqualified" : ""}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => void handleToggleDisqualify(p)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      backgroundColor: p.disqualified
                        ? "rgba(34,197,94,0.16)"
                        : "rgba(239,68,68,0.14)",
                      borderWidth: 1,
                      borderColor: p.disqualified ? "#22c55e" : "rgba(239,68,68,0.45)",
                    }}
                  >
                    {p.disqualified ? (
                      <CheckCircle2 size={12} color="#4ade80" />
                    ) : (
                      <Ban size={12} color="#fca5a5" />
                    )}
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "800",
                        color: p.disqualified ? "#86efac" : "#fca5a5",
                      }}
                    >
                      {p.disqualified ? "Restore" : "Disqualify"}
                    </Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>
        </View>
      ) : null}

      {/* Publish Winners Modal */}
      <Modal
        visible={publishModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPublishModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.8)",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 420,
              backgroundColor: "#131315",
              borderWidth: 1.3,
              borderColor: "#2e2c2a",
              borderRadius: 18,
              padding: 18,
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "900", color: TEXT }}>
              Publish Winners?
            </Text>
            <Text style={{ fontSize: 12.5, color: MUTED, lineHeight: 19 }}>
              This snapshots the top ranked hashtag entries and moves the competition into Weekly results.
            </Text>
            <TextInput
              value={publishSummary}
              onChangeText={setPublishSummary}
              placeholder="Winner announcement summary (optional)"
              placeholderTextColor="#6e6a64"
              multiline
              style={[inputStyle, { minHeight: 72, textAlignVertical: "top" }]}
            />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                onPress={() => setPublishModalOpen(false)}
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "700", color: TEXT }}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={publishing}
                onPress={() => void handlePublishWinners()}
                style={{
                  flex: 1,
                  borderRadius: 999,
                  backgroundColor: "#22c55e",
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 10,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "900", color: "#000" }}>
                  {publishing ? "Publishing..." : "Publish Now"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const inputStyle = {
  backgroundColor: "#0a0a0b",
  borderWidth: 1.2,
  borderColor: "#2e2c2a",
  borderRadius: 12,
  color: "#f5f0e6",
  paddingHorizontal: 12,
  paddingVertical: 10,
  fontSize: 16,
};
