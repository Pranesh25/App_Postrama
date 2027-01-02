import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  AtSign,
  Bell,
  Check,
  Download,
  ExternalLink,
  Lock,
  LogIn,
  LogOut,
  Save,
  Shield,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { DoodleLoader } from "@/components/ui/DoodleLoader";
import { supabase } from "@/integrations/supabase/client";
import {
  cancelAccountDeletion,
  fetchUserPreferences,
  saveUserPreferences,
  scheduleAccountDeletion,
  updateUserProfile,
} from "@/lib/data/postRepository";
import type { UserPreferences } from "@/lib/data/types";
import { BlockedUsersSection } from "@/components/settings/BlockedUsersSection";
import { useAuth } from "@/providers/AuthProvider";
import { countWords, validateSocialLink } from "@/lib/utils/linkValidation";

type SettingsTab = "profile" | "notifications" | "privacy" | "account";

const MAX_BIO_WORDS = 100;
const FOUR_MONTHS_MS = 1000 * 60 * 60 * 24 * 122;

function getNextHandleChangeDate(changedAt: string | null | undefined): Date | null {
  if (!changedAt) return null;
  const dt = new Date(changedAt);
  if (Number.isNaN(dt.getTime())) return null;
  const next = new Date(dt);
  next.setMonth(next.getMonth() + 4);
  if (next.getTime() <= Date.now()) return null;
  // Guard minor calendar rollovers
  return next.getTime() - dt.getTime() > 0 && next.getTime() > Date.now()
    ? next
    : new Date(dt.getTime() + FOUR_MONTHS_MS);
}

/**
 * OLED Black Doodled/Zine Settings page with:
 * - Back arrow returning to /profile
 * - Display name + unique @handle (once every 4 months, enforced in Postgres)
 * - Alerts, Privacy, and Account (connected login, Export Data, legal links, Sign Out)
 */
export default function SettingsScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading, signOut, refreshUser } = useAuth();
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingAction, setDeletingAction] = useState(false);
  const saveScale = useRef(new Animated.Value(1)).current;
  const saveRingTilt = useRef(new Animated.Value(0)).current;
  const USE_NATIVE_DRIVER = Platform.OS !== "web";
  const [exporting, setExporting] = useState(false);
  const [authInfo, setAuthInfo] = useState<{
    email: string | null;
    provider: string | null;
  }>({ email: null, provider: null });
  const [notice, setNotice] = useState<{
    kind: "error" | "ok";
    text: string;
  } | null>(null);

  // Profile form state
  const [displayName, setDisplayName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [customUrl, setCustomUrl] = useState("");

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Settings — Postrama";
    }
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!user?.profile) return;
    setDisplayName(user.profile.display_name || "");
    setHandle(user.profile.username || "");
    setBio(user.profile.bio || "");
    setLocation(user.profile.location || "");
    setCustomUrl(user.profile.social_links?.custom || "");
  }, [user?.profile]);

  useEffect(() => {
    if (!supabase || !isAuthenticated) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      const authUser = data.session?.user;
      if (!active || !authUser) return;
      const provider =
        (authUser.app_metadata?.provider as string | undefined) ||
        authUser.identities?.[0]?.provider ||
        "email";
      setAuthInfo({
        email: authUser.email ?? null,
        provider,
      });
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const { data: prefs } = useQuery({
    queryKey: ["user-preferences", user?.id],
    queryFn: () => fetchUserPreferences(user?.id ?? null),
  });

  const nextHandleDate = getNextHandleChangeDate(user?.profile?.username_changed_at);
  const handleLocked = Boolean(nextHandleDate);

  const handleSaveProfile = async () => {
    if (!user?.id) return;
    setNotice(null);

    if (countWords(bio) > MAX_BIO_WORDS) {
      setNotice({
        kind: "error",
        text: `Keep your bio under ${MAX_BIO_WORDS} words.`,
      });
      return;
    }

    const cleanedHandle = handle.trim().toLowerCase().replace(/^@/, "");
    const handleChanged = cleanedHandle !== (user.profile?.username || "").toLowerCase();

    if (handleChanged) {
      if (handleLocked && nextHandleDate) {
        setNotice({
          kind: "error",
          text: `You can change your @handle again on ${nextHandleDate.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}.`,
        });
        return;
      }
      if (!/^[a-z0-9_]{3,24}$/.test(cleanedHandle)) {
        setNotice({
          kind: "error",
          text: "Handle must be 3–24 characters (lowercase letters, numbers, or underscores).",
        });
        return;
      }
    }

    const urlError = validateSocialLink("custom", customUrl);
    if (urlError) {
      setNotice({ kind: "error", text: urlError });
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile(user.id, {
        display_name: displayName.trim() || cleanedHandle || user.profile?.username || "Member",
        ...(handleChanged ? { username: cleanedHandle } : {}),
        bio: bio.trim(),
        location: location.trim(),
        social_links: {
          ...(user.profile?.social_links ?? {}),
          custom: customUrl.trim() || undefined,
        },
      });
      await refreshUser();
      await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      await queryClient.invalidateQueries({ queryKey: ["pilot-posts"] });
      setSavedFlash(true);
      Animated.sequence([
        Animated.spring(saveScale, {
          toValue: 1.08,
          friction: 4,
          tension: 260,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(saveScale, {
          toValue: 1,
          friction: 5,
          tension: 220,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
      Animated.sequence([
        Animated.timing(saveRingTilt, {
          toValue: 1,
          duration: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(saveRingTilt, {
          toValue: 0,
          friction: 5,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
      setTimeout(() => setSavedFlash(false), 2500);
      setNotice({
        kind: "ok",
        text: handleChanged
          ? `Profile saved! Your new handle is @${cleanedHandle}.`
          : "Profile saved.",
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not save profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  const togglePref = async (key: keyof UserPreferences, value: boolean) => {
    if (!user?.id) return;
    await saveUserPreferences(user.id, { [key]: value });
    await queryClient.invalidateQueries({ queryKey: ["user-preferences", user.id] });
  };

  const setDmPermission = async (val: UserPreferences["dmPermission"]) => {
    if (!user?.id) return;
    await saveUserPreferences(user.id, { dmPermission: val });
    await queryClient.invalidateQueries({ queryKey: ["user-preferences", user.id] });
  };

  const handleExportData = async () => {
    if (!supabase || !isAuthenticated) return;
    setExporting(true);
    setNotice(null);
    try {
      const { data, error } = await supabase.functions.invoke("export-user-data");
      if (error) throw error;
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `postrama-data-${user?.profile?.username || "account"}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
      setNotice({ kind: "ok", text: "Your data export is ready." });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not export data right now.",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleScheduleDeletion = async () => {
    if (!user?.id) return;
    setDeletingAction(true);
    setNotice(null);
    try {
      const targetIso = await scheduleAccountDeletion(user.id);
      await refreshUser();
      setDeleteModalOpen(false);
      const dt = new Date(targetIso).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      setNotice({
        kind: "ok",
        text: `Deletion scheduled for ${dt}. You can cancel anytime within 4 months.`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not schedule deletion.",
      });
    } finally {
      setDeletingAction(false);
    }
  };

  const handleCancelDeletion = async () => {
    if (!user?.id) return;
    setDeletingAction(true);
    setNotice(null);
    try {
      await cancelAccountDeletion(user.id);
      await refreshUser();
      setNotice({
        kind: "ok",
        text: "Account deletion cancelled. Welcome back!",
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not cancel deletion.",
      });
    } finally {
      setDeletingAction(false);
    }
  };

  const scheduledDeleteDate = (() => {
    const raw = user?.profile?.deletion_scheduled_at;
    if (!raw) return null;
    const dt = new Date(raw);
    return Number.isNaN(dt.getTime()) ? null : dt;
  })();

  const handleSignOut = async () => {
    if (Platform.OS === "web") {
      await signOut();
      router.replace("/auth");
      return;
    }
    Alert.alert("Sign out?", "You'll be signed out of this device.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/auth");
        },
      },
    ]);
  };

  const renderSwitchRow = (
    label: string,
    description: string,
    value: boolean,
    onChange: (v: boolean) => void
  ) => (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 14,
        borderBottomWidth: 1,
        borderStyle: "dashed",
        borderBottomColor: "#262523",
        paddingVertical: 13,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#f5f0e6" }}>
          {label}
        </Text>
        <Text style={{ fontSize: 11.5, color: "#9e9890", marginTop: 2 }}>
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#3a3835", true: "#fa8231" }}
        thumbColor="#ffffff"
      />
    </View>
  );

  const providerLabel =
    authInfo.provider === "google"
      ? "Google"
      : authInfo.provider
        ? authInfo.provider.charAt(0).toUpperCase() + authInfo.provider.slice(1)
        : "Email";

  const joinedLabel = (() => {
    if (!user?.profile?.created_at) return "";
    try {
      return new Date(user.profile.created_at).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      });
    } catch {
      return "";
    }
  })();

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000", position: "relative" }}
    >
      {/* Sparse corner doodles */}
      <Svg
        width={60}
        height={60}
        viewBox="0 0 60 60"
        pointerEvents="none"
        style={{ position: "absolute", top: 72, left: 12, opacity: 0.28 }}
      >
        <Path
          d="M20 8 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z"
          fill="#c8a34b"
        />
        <Circle
          cx={44}
          cy={42}
          r={4}
          fill="none"
          stroke="#fa8231"
          strokeWidth={1.3}
        />
      </Svg>
      <Svg
        width={72}
        height={38}
        viewBox="0 0 72 38"
        pointerEvents="none"
        style={{ position: "absolute", bottom: 90, right: 14, opacity: 0.24 }}
      >
        <Path
          d="M4 24 q11 -11 22 0 t22 0 t18 -5"
          fill="none"
          stroke="#e8dec8"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <Path
          d="M56 4 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z"
          fill="#fa8231"
        />
      </Svg>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: 110,
            alignItems: "center",
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ width: "100%", maxWidth: 600, gap: 14 }}>
            {/* Header with Back arrow -> Profile */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Pressable
                  onPress={() => router.replace("/(tabs)/profile")}
                  accessibilityLabel="Back to profile"
                  style={({ pressed }) => [
                    {
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      backgroundColor: "#131315",
                      borderWidth: 1.3,
                      borderColor: "#2e2c2a",
                      alignItems: "center",
                      justifyContent: "center",
                    },
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <ArrowLeft size={18} color="#f5f0e6" strokeWidth={2.2} />
                </Pressable>
                <View>
                  <Text style={{ fontSize: 19, fontWeight: "900", color: "#f5f0e6" }}>
                    Settings
                  </Text>
                  <Svg width={56} height={6} viewBox="0 0 56 6">
                    <Path
                      d="M1 3 Q7 0 13 3 T27 3 T41 3 T55 3"
                      fill="none"
                      stroke="#fa8231"
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  </Svg>
                </View>
              </View>

              {isAuthenticated ? (
                <Pressable
                  onPress={() => void handleSignOut()}
                  style={({ pressed }) => [
                    {
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      borderRadius: 999,
                      backgroundColor: "#131315",
                      borderWidth: 1.2,
                      borderColor: "rgba(239,68,68,0.38)",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                    },
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <LogOut size={13} color="#fca5a5" />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#fca5a5" }}>
                    Sign Out
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => router.push("/auth")}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    borderRadius: 999,
                    backgroundColor: "#fa8231",
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                  }}
                >
                  <LogIn size={13} color="#ffffff" />
                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#ffffff" }}>
                    Sign In
                  </Text>
                </Pressable>
              )}
            </View>

            {/* 4 Doodled Section Pill Tabs */}
            <View style={{ flexDirection: "row", gap: 7 }}>
              {(
                [
                  { id: "profile", label: "Profile", Icon: UserIcon },
                  { id: "notifications", label: "Alerts", Icon: Bell },
                  { id: "privacy", label: "Privacy", Icon: Lock },
                  { id: "account", label: "Account", Icon: Shield },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = tab === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => {
                      setNotice(null);
                      setTab(id);
                    }}
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 5,
                        borderRadius: 999,
                        paddingVertical: 8,
                        backgroundColor: active
                          ? "rgba(250,130,49,0.16)"
                          : "#131315",
                        borderWidth: 1.2,
                        borderColor: active ? "#fa8231" : "#2e2c2a",
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Icon
                      size={13}
                      color={active ? "#fa8231" : id === "account" ? "#c8a34b" : "#9e9890"}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: active ? "800" : "600",
                        color: active ? "#fa8231" : "#f5f0e6",
                      }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Auto-dismissing inline notice */}
            {notice ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor:
                    notice.kind === "error"
                      ? "rgba(239,68,68,0.5)"
                      : "rgba(16,185,129,0.5)",
                  backgroundColor:
                    notice.kind === "error"
                      ? "rgba(239,68,68,0.14)"
                      : "rgba(16,185,129,0.14)",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <Text
                  style={{
                    flex: 1,
                    fontSize: 12,
                    fontWeight: "600",
                    color: notice.kind === "error" ? "#fca5a5" : "#6ee7b7",
                  }}
                >
                  {notice.text}
                </Text>
                <Pressable onPress={() => setNotice(null)} hitSlop={8}>
                  <X
                    size={14}
                    color={notice.kind === "error" ? "#fca5a5" : "#6ee7b7"}
                  />
                </Pressable>
              </View>
            ) : null}

            {/* Main Zine Card with Hard-Offset Gold Shadow */}
            <View style={{ position: "relative" }}>
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 4,
                  left: 4,
                  right: -4,
                  bottom: -4,
                  borderRadius: 24,
                  backgroundColor: "#c8a34b",
                }}
              />
              <View
                style={{
                  borderRadius: 22,
                  borderWidth: 1.5,
                  borderColor: "#2e2c2a",
                  backgroundColor: "#131315",
                  padding: 16,
                  gap: 14,
                  position: "relative",
                }}
              >
                {tab === "profile" ? (
                  authLoading ? (
                    <View style={{ alignItems: "center", paddingVertical: 32 }}>
                      <DoodleLoader size={28} />
                    </View>
                  ) : !isAuthenticated ? (
                    <View style={{ alignItems: "center", gap: 12, paddingVertical: 28 }}>
                      <Text style={{ fontSize: 13.5, color: "#9e9890", textAlign: "center" }}>
                        Sign in to edit your display name, @handle, bio, and links.
                      </Text>
                      <Pressable
                        onPress={() => router.push("/auth")}
                        style={{
                          borderRadius: 999,
                          backgroundColor: "#fa8231",
                          paddingHorizontal: 20,
                          paddingVertical: 10,
                        }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: "800", color: "#ffffff" }}>
                          Sign In
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={{ gap: 14 }}>
                      {/* Connected login banner */}
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          borderRadius: 14,
                          borderWidth: 1,
                          borderStyle: "dashed",
                          borderColor: "#2e2c2a",
                          backgroundColor: "#0a0a0b",
                          paddingHorizontal: 12,
                          paddingVertical: 10,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                            Signed in with {providerLabel}
                          </Text>
                          {authInfo.email ? (
                            <Text style={{ fontSize: 11.5, color: "#9e9890", marginTop: 1 }}>
                              {authInfo.email}
                            </Text>
                          ) : null}
                        </View>
                        <View
                          style={{
                            borderRadius: 999,
                            backgroundColor: "rgba(200,163,75,0.14)",
                            borderWidth: 1,
                            borderColor: "rgba(200,163,75,0.4)",
                            paddingHorizontal: 9,
                            paddingVertical: 3,
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: "800", color: "#c8a34b" }}>
                            {user?.tier?.toUpperCase() || "FREE"}
                          </Text>
                        </View>
                      </View>

                      {/* Display Name */}
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                          Display Name
                        </Text>
                        <TextInput
                          value={displayName}
                          onChangeText={setDisplayName}
                          placeholder="Your name"
                          placeholderTextColor="#6e6a64"
                          style={{
                            borderRadius: 14,
                            borderWidth: 1.2,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#0a0a0b",
                            paddingHorizontal: 13,
                            paddingVertical: 10,
                            fontSize: 14,
                            color: "#f5f0e6",
                          }}
                        />
                      </View>

                      {/* Unique @handle (once every 4 months) */}
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                          Handle
                        </Text>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            borderRadius: 14,
                            borderWidth: 1.2,
                            borderColor: handleLocked ? "#262523" : "#2e2c2a",
                            backgroundColor: "#0a0a0b",
                            paddingHorizontal: 12,
                            opacity: handleLocked ? 0.65 : 1,
                          }}
                        >
                          <AtSign size={15} color="#fa8231" />
                          <TextInput
                            value={handle}
                            editable={!handleLocked}
                            onChangeText={(val) =>
                              setHandle(
                                val.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24)
                              )
                            }
                            placeholder="your_handle"
                            placeholderTextColor="#6e6a64"
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={{
                              flex: 1,
                              paddingHorizontal: 6,
                              paddingVertical: 10,
                              fontSize: 14,
                              fontWeight: "600",
                              color: "#f5f0e6",
                            }}
                          />
                        </View>
                        <Text style={{ fontSize: 11.5, color: handleLocked ? "#c8a34b" : "#9e9890" }}>
                          {handleLocked && nextHandleDate
                            ? `Handle locked · Next change available on ${nextHandleDate.toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}`
                            : "Unique handle · Can only be changed once every 4 months."}
                        </Text>
                      </View>

                      {/* Bio */}
                      <View style={{ gap: 6 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                            Bio
                          </Text>
                          <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                            {countWords(bio)} / {MAX_BIO_WORDS} words
                          </Text>
                        </View>
                        <TextInput
                          value={bio}
                          onChangeText={setBio}
                          placeholder="Tell people what you build or write about..."
                          placeholderTextColor="#6e6a64"
                          multiline
                          textAlignVertical="top"
                          style={{
                            minHeight: 88,
                            borderRadius: 14,
                            borderWidth: 1.2,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#0a0a0b",
                            paddingHorizontal: 13,
                            paddingVertical: 10,
                            fontSize: 14,
                            color: "#f5f0e6",
                          }}
                        />
                      </View>

                      {/* Location */}
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                          Location
                        </Text>
                        <TextInput
                          value={location}
                          onChangeText={setLocation}
                          placeholder="City, Country"
                          placeholderTextColor="#6e6a64"
                          style={{
                            borderRadius: 14,
                            borderWidth: 1.2,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#0a0a0b",
                            paddingHorizontal: 13,
                            paddingVertical: 10,
                            fontSize: 14,
                            color: "#f5f0e6",
                          }}
                        />
                      </View>

                      {/* Custom Link */}
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                          Website / Link
                        </Text>
                        <TextInput
                          value={customUrl}
                          onChangeText={setCustomUrl}
                          placeholder="https://postrama.com"
                          placeholderTextColor="#6e6a64"
                          autoCapitalize="none"
                          keyboardType="url"
                          style={{
                            borderRadius: 14,
                            borderWidth: 1.2,
                            borderColor: "#2e2c2a",
                            backgroundColor: "#0a0a0b",
                            paddingHorizontal: 13,
                            paddingVertical: 10,
                            fontSize: 14,
                            color: "#f5f0e6",
                          }}
                        />
                      </View>

                      {/* Option B: Animated Scribble-Ring Save button (turns green when saved) */}
                      <Animated.View
                        style={{
                          alignSelf: "center",
                          marginTop: 8,
                          transform: [
                            { scale: saveScale },
                            {
                              rotate: saveRingTilt.interpolate({
                                inputRange: [0, 1],
                                outputRange: ["0deg", "-2.5deg"],
                              }),
                            },
                          ],
                        }}
                      >
                        <Pressable
                          onPress={() => void handleSaveProfile()}
                          disabled={saving}
                          onPressIn={() => {
                            Animated.spring(saveScale, {
                              toValue: 0.94,
                              useNativeDriver: USE_NATIVE_DRIVER,
                            }).start();
                          }}
                          onPressOut={() => {
                            Animated.spring(saveScale, {
                              toValue: 1,
                              friction: 4,
                              useNativeDriver: USE_NATIVE_DRIVER,
                            }).start();
                          }}
                          style={{
                            position: "relative",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            borderRadius: 999,
                            backgroundColor: savedFlash
                              ? "rgba(16,185,129,0.18)"
                              : "#0a0a0b",
                            paddingHorizontal: 32,
                            paddingVertical: 13,
                            minWidth: 196,
                          }}
                        >
                          <Svg
                            viewBox="0 0 200 54"
                            preserveAspectRatio="none"
                            pointerEvents="none"
                            style={{
                              position: "absolute",
                              top: -2,
                              left: -2,
                              right: -2,
                              bottom: -2,
                              width: "102%",
                              height: "108%",
                            }}
                          >
                            <Path
                              d="M28 5 C84 1 142 2 174 7 C194 11 196 38 170 47 C124 52 58 51 24 46 C4 42 4 11 32 6"
                              fill="none"
                              stroke={savedFlash ? "#10b981" : "#fa8231"}
                              strokeWidth={2.2}
                              strokeLinecap="round"
                            />
                            <Path
                              d="M32 7 C88 3 138 4 168 9"
                              fill="none"
                              stroke={savedFlash ? "#6ee7b7" : "#c8a34b"}
                              strokeWidth={1.4}
                              strokeDasharray="7 5"
                              strokeLinecap="round"
                            />
                          </Svg>
                          {savedFlash ? (
                            <Check size={16} color="#6ee7b7" strokeWidth={2.6} />
                          ) : (
                            <Save size={15} color="#fa8231" />
                          )}
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: "800",
                              color: savedFlash ? "#6ee7b7" : "#f5f0e6",
                            }}
                          >
                            {saving
                              ? "Saving..."
                              : savedFlash
                                ? "Saved ✓"
                                : "Save changes"}
                          </Text>
                        </Pressable>
                      </Animated.View>
                    </View>
                  )
                ) : tab === "notifications" && prefs ? (
                  <View>
                    {renderSwitchRow(
                      "All Notifications",
                      "Master switch — turn off to pause every notification at once",
                      prefs.allNotifications,
                      (v) => void togglePref("allNotifications", v)
                    )}
                    <View
                      style={{
                        opacity: prefs.allNotifications ? 1 : 0.45,
                      }}
                    >
                      {renderSwitchRow(
                        "Likes",
                        "When someone likes your post or video",
                        prefs.likeNotifications,
                        (v) => void togglePref("likeNotifications", v)
                      )}
                      {renderSwitchRow(
                        "Comments & Replies",
                        "Activity on your posts and threads",
                        prefs.commentNotifications,
                        (v) => void togglePref("commentNotifications", v)
                      )}
                      {renderSwitchRow(
                        "Direct Messages",
                        "New messages in your inbox",
                        prefs.dmNotifications,
                        (v) => void togglePref("dmNotifications", v)
                      )}
                      {renderSwitchRow(
                        "New Followers",
                        "When someone follows your profile",
                        prefs.followNotifications,
                        (v) => void togglePref("followNotifications", v)
                      )}
                      {renderSwitchRow(
                        "Community Activity",
                        "New posts in joined communities and new members",
                        prefs.communityNotifications,
                        (v) => void togglePref("communityNotifications", v)
                      )}
                      {renderSwitchRow(
                        "Mentions",
                        "When someone tags you with @handle",
                        prefs.mentionNotifications,
                        (v) => void togglePref("mentionNotifications", v)
                      )}
                      {renderSwitchRow(
                        "Push Notifications",
                        "Mobile push delivery when enabled",
                        prefs.pushNotifications,
                        (v) => void togglePref("pushNotifications", v)
                      )}
                      {renderSwitchRow(
                        "Email Notifications",
                        "Weekly digest and important account updates",
                        prefs.emailNotifications,
                        (v) => void togglePref("emailNotifications", v)
                      )}
                    </View>
                  </View>
                ) : tab === "privacy" && prefs ? (
                  <View style={{ gap: 6 }}>
                    {renderSwitchRow(
                      "Private Profile",
                      "Approve followers before they see your posts",
                      prefs.privateProfile,
                      (v) => void togglePref("privateProfile", v)
                    )}
                    {renderSwitchRow(
                      "Show Online Status",
                      "Let people see when you are active",
                      prefs.showOnlineStatus,
                      (v) => void togglePref("showOnlineStatus", v)
                    )}
                    {renderSwitchRow(
                      "Searchable Profile",
                      "Allow your profile to appear in Explore search",
                      prefs.searchable,
                      (v) => void togglePref("searchable", v)
                    )}

                    <View style={{ marginTop: 10, gap: 8 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#f5f0e6" }}>
                        Who can send you DMs?
                      </Text>
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        {(["everyone", "followers", "nobody"] as const).map((opt) => {
                          const active = prefs.dmPermission === opt;
                          return (
                            <Pressable
                              key={opt}
                              onPress={() => void setDmPermission(opt)}
                              style={{
                                flex: 1,
                                alignItems: "center",
                                borderRadius: 999,
                                borderWidth: 1.2,
                                borderColor: active ? "#fa8231" : "#2e2c2a",
                                backgroundColor: active
                                  ? "rgba(250,130,49,0.16)"
                                  : "#0a0a0b",
                                paddingVertical: 9,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 12.5,
                                  fontWeight: "700",
                                  color: active ? "#fa8231" : "#f5f0e6",
                                  textTransform: "capitalize",
                                }}
                              >
                                {opt}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    {user?.id ? (
                      <BlockedUsersSection currentUserId={user.id} />
                    ) : null}
                  </View>
                ) : tab === "account" ? (
                  <View style={{ gap: 14 }}>
                    {/* Summary */}
                    <View
                      style={{
                        borderRadius: 16,
                        borderWidth: 1,
                        borderStyle: "dashed",
                        borderColor: "#2e2c2a",
                        backgroundColor: "#0a0a0b",
                        padding: 14,
                        gap: 6,
                      }}
                    >
                      <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#f5f0e6" }}>
                        @{user?.profile?.username || "guest"}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#9e9890" }}>
                        Login: {providerLabel}
                        {authInfo.email ? ` · ${authInfo.email}` : ""}
                      </Text>
                      {joinedLabel ? (
                        <Text style={{ fontSize: 12, color: "#c8a34b" }}>
                          Member since {joinedLabel} · Plan: {user?.tier?.toUpperCase() || "FREE"}
                        </Text>
                      ) : null}
                    </View>

                    {/* Export data */}
                    {isAuthenticated ? (
                      <Pressable
                        onPress={() => void handleExportData()}
                        disabled={exporting}
                        style={({ pressed }) => [
                          {
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            borderRadius: 14,
                            borderWidth: 1.2,
                            borderColor: "rgba(200,163,75,0.45)",
                            backgroundColor: "#0a0a0b",
                            padding: 13,
                          },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                          <Download size={16} color="#c8a34b" />
                          <View>
                            <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#f5f0e6" }}>
                              {exporting ? "Preparing export..." : "Export my data"}
                            </Text>
                            <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                              Download a copy of your Postrama account data
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    ) : null}

                    {/* Delete Account (4-month retention window) */}
                    {isAuthenticated ? (
                      scheduledDeleteDate ? (
                        <View
                          style={{
                            borderRadius: 16,
                            borderWidth: 1.2,
                            borderColor: "rgba(239,68,68,0.45)",
                            backgroundColor: "rgba(239,68,68,0.09)",
                            padding: 14,
                            gap: 10,
                          }}
                        >
                          <View style={{ gap: 3 }}>
                            <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#fca5a5" }}>
                              Deletion scheduled
                            </Text>
                            <Text style={{ fontSize: 12, lineHeight: 17, color: "#e8dec8" }}>
                              Your data is kept for 4 months in case you come back, and will be
                              permanently deleted on{" "}
                              {scheduledDeleteDate.toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                              .
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => void handleCancelDeletion()}
                            disabled={deletingAction}
                            style={{
                              alignSelf: "flex-start",
                              borderRadius: 999,
                              backgroundColor: "#10b981",
                              paddingHorizontal: 16,
                              paddingVertical: 8,
                            }}
                          >
                            <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                              {deletingAction ? "Cancelling..." : "Cancel deletion & keep account"}
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => setDeleteModalOpen(true)}
                          style={({ pressed }) => [
                            {
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 10,
                              borderRadius: 14,
                              borderWidth: 1.2,
                              borderColor: "rgba(239,68,68,0.38)",
                              backgroundColor: "#0a0a0b",
                              padding: 13,
                            },
                            pressed && { opacity: 0.8 },
                          ]}
                        >
                          <Trash2 size={16} color="#fca5a5" />
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#fca5a5" }}>
                              Delete account
                            </Text>
                            <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                              Retained for 4 months in case you return, then deleted permanently
                            </Text>
                          </View>
                        </Pressable>
                      )
                    ) : null}

                    {/* Quick Links */}
                    <View style={{ gap: 6 }}>
                      <Text style={{ fontSize: 12, fontWeight: "700", color: "#b8b2a8" }}>
                        About &amp; Legal
                      </Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {(
                          [
                            { label: "About", route: "/about" },
                            { label: "Terms", route: "/terms" },
                            { label: "Privacy", route: "/privacy" },
                            { label: "Guidelines", route: "/guidelines" },
                            { label: "Contact", route: "/contact" },
                          ] as const
                        ).map((item) => (
                          <Pressable
                            key={item.route}
                            onPress={() => router.push(item.route)}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 5,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: "#2e2c2a",
                              backgroundColor: "#0a0a0b",
                              paddingHorizontal: 12,
                              paddingVertical: 7,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: "600", color: "#e8dec8" }}>
                              {item.label}
                            </Text>
                            <ExternalLink size={11} color="#9e9890" />
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  </View>
                ) : (
                  <View style={{ paddingVertical: 28, alignItems: "center" }}>
                    <DoodleLoader size={42} label="Loading..." />
                  </View>
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Delete Account Confirmation Modal (4-month recovery window) */}
      <Modal
        visible={deleteModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deletingAction) setDeleteModalOpen(false);
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.82)",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 400,
              borderRadius: 22,
              borderWidth: 1.4,
              borderColor: "rgba(239,68,68,0.45)",
              backgroundColor: "#131315",
              padding: 18,
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 17, fontWeight: "800", color: "#f5f0e6" }}>
              Delete your account?
            </Text>
            <Text style={{ fontSize: 13, lineHeight: 19, color: "#b8b2a8" }}>
              We will keep your account and data for{" "}
              <Text style={{ fontWeight: "800", color: "#c8a34b" }}>4 months</Text>{" "}
              in case you decide to come back. After 4 months, your account and all
              associated information will be permanently deleted.
            </Text>
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
              <Pressable
                onPress={() => setDeleteModalOpen(false)}
                disabled={deletingAction}
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  paddingHorizontal: 16,
                  paddingVertical: 9,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#c8c2b8" }}>
                  Keep account
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void handleScheduleDeletion()}
                disabled={deletingAction}
                style={{
                  borderRadius: 999,
                  backgroundColor: "#ef4444",
                  paddingHorizontal: 16,
                  paddingVertical: 9,
                  opacity: deletingAction ? 0.65 : 1,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                  {deletingAction ? "Scheduling..." : "Delete account"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
