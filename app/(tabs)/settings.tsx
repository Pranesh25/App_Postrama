import React, { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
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
import { Bell, Lock, LogIn, LogOut, Save, User as UserIcon } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import {
  fetchUserPreferences,
  saveUserPreferences,
  updateUserProfile,
} from "@/lib/data/postRepository";
import type { UserPreferences } from "@/lib/data/types";
import { useAuth } from "@/providers/AuthProvider";
import { countWords, validateSocialLink } from "@/lib/utils/linkValidation";
import { cn } from "@/lib/utils";

type SettingsTab = "profile" | "notifications" | "privacy";

const MAX_BIO_WORDS = 100;

/**
 * Phase 3 — Mobile refactor of twttr-clone-central/src/pages/Settings.tsx.
 * Covers Profile edit (display name, bio, location, custom link), Notification
 * switches, Privacy controls, and Sign Out.
 */
export default function SettingsScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, signOut, refreshUser } = useAuth();
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [saving, setSaving] = useState(false);

  // Profile form state
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [customUrl, setCustomUrl] = useState("");

  useEffect(() => {
    if (!user?.profile) return;
    setDisplayName(user.profile.display_name || "");
    setBio(user.profile.bio || "");
    setLocation(user.profile.location || "");
    setCustomUrl(user.profile.social_links?.custom || "");
  }, [user?.profile]);

  const { data: prefs } = useQuery({
    queryKey: ["user-preferences", user?.id],
    queryFn: () => fetchUserPreferences(user?.id ?? null),
  });

  const handleSaveProfile = async () => {
    if (!user?.id) return;
    if (countWords(bio) > MAX_BIO_WORDS) {
      Alert.alert("Bio too long", `Keep your bio under ${MAX_BIO_WORDS} words.`);
      return;
    }
    const urlError = validateSocialLink("custom", customUrl);
    if (urlError) {
      Alert.alert("Invalid link", urlError);
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile(user.id, {
        display_name: displayName.trim() || user.profile?.username || "Member",
        bio: bio.trim(),
        location: location.trim(),
        social_links: {
          ...(user.profile?.social_links ?? {}),
          custom: customUrl.trim() || undefined,
        },
      });
      await refreshUser();
      await queryClient.invalidateQueries({ queryKey: ["profile-detail"] });
      Alert.alert("Saved", "Your profile changes have been saved.");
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
    <View className="flex-row items-center justify-between gap-4 border-b border-border dark:border-border-dark py-3.5">
      <View className="flex-1">
        <Text className="text-sm font-medium text-foreground dark:text-foreground-dark">
          {label}
        </Text>
        <Text className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground-dark">
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#64748b", true: "#fa8231" }}
        thumbColor="#ffffff"
      />
    </View>
  );

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      {/* Header */}
      <View className="flex-row items-center justify-between border-b border-border dark:border-border-dark px-4 py-3">
        <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
          Settings
        </Text>

        {isAuthenticated ? (
          <Button variant="outline" size="sm" onPress={handleSignOut}>
            <LogOut size={14} color="#ef4444" />
            <Text className="text-xs font-semibold text-destructive">
              Sign Out
            </Text>
          </Button>
        ) : (
          <Button size="sm" onPress={() => router.push("/auth")}>
            <LogIn size={14} color="#ffffff" />
            <Text className="text-xs font-semibold text-white">Sign In</Text>
          </Button>
        )}
      </View>

      {/* Section Tabs */}
      <View className="flex-row border-b border-border dark:border-border-dark">
        {(
          [
            { id: "profile", label: "Profile", icon: UserIcon },
            { id: "notifications", label: "Alerts", icon: Bell },
            { id: "privacy", label: "Privacy", icon: Lock },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <Pressable
              key={id}
              onPress={() => setTab(id)}
              className="flex-1 flex-row items-center justify-center gap-1.5 py-3"
            >
              <Icon size={14} color={active ? "#fa8231" : "#64748b"} />
              <Text
                className={cn(
                  "text-xs",
                  active
                    ? "font-bold text-primary"
                    : "font-medium text-muted-foreground dark:text-muted-foreground-dark"
                )}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="p-4 pb-10 gap-4"
          keyboardShouldPersistTaps="handled"
        >
          {tab === "profile" ? (
            !isAuthenticated ? (
              <View className="items-center gap-3 py-12 px-4">
                <Text className="text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
                  Sign in to edit your profile name, bio, location, and links.
                </Text>
                <Button onPress={() => router.push("/auth")}>Sign In</Button>
              </View>
            ) : (
              <View className="gap-4">
                <View>
                  <Text className="mb-1 text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                    Display Name
                  </Text>
                  <TextInput
                    value={displayName}
                    onChangeText={setDisplayName}
                    placeholder="Your name"
                    placeholderTextColor="#94a3b8"
                    className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
                  />
                </View>

                <View>
                  <View className="mb-1 flex-row justify-between">
                    <Text className="text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                      Bio
                    </Text>
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                      {countWords(bio)} / {MAX_BIO_WORDS} words
                    </Text>
                  </View>
                  <TextInput
                    value={bio}
                    onChangeText={setBio}
                    placeholder="Tell people what you build or write about..."
                    placeholderTextColor="#94a3b8"
                    multiline
                    textAlignVertical="top"
                    className="min-h-[90px] rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
                  />
                </View>

                <View>
                  <Text className="mb-1 text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                    Location
                  </Text>
                  <TextInput
                    value={location}
                    onChangeText={setLocation}
                    placeholder="City, Country"
                    placeholderTextColor="#94a3b8"
                    className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
                  />
                </View>

                <View>
                  <Text className="mb-1 text-xs font-medium text-muted-foreground dark:text-muted-foreground-dark">
                    Website / Custom Link (https://)
                  </Text>
                  <TextInput
                    value={customUrl}
                    onChangeText={setCustomUrl}
                    placeholder="https://postrama.com"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    keyboardType="url"
                    className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark px-3.5 py-2.5 text-sm text-foreground dark:text-foreground-dark"
                  />
                </View>

                <Button
                  onPress={handleSaveProfile}
                  loading={saving}
                  className="mt-2 py-3"
                >
                  <Save size={16} color="#ffffff" />
                  <Text className="text-sm font-semibold text-white">
                    Save Changes
                  </Text>
                </Button>
              </View>
            )
          ) : tab === "notifications" && prefs ? (
            <View>
              {renderSwitchRow(
                "Push Notifications",
                "Likes, comments, and mentions on mobile",
                prefs.pushNotifications,
                (v) => togglePref("pushNotifications", v)
              )}
              {renderSwitchRow(
                "Email Notifications",
                "Weekly digest and important account updates",
                prefs.emailNotifications,
                (v) => togglePref("emailNotifications", v)
              )}
              {renderSwitchRow(
                "Mentions",
                "When someone tags you with @username",
                prefs.mentionNotifications,
                (v) => togglePref("mentionNotifications", v)
              )}
              {renderSwitchRow(
                "New Followers",
                "When someone follows your profile",
                prefs.followNotifications,
                (v) => togglePref("followNotifications", v)
              )}
              {renderSwitchRow(
                "Comments & Replies",
                "Activity on your posts and threads",
                prefs.commentNotifications,
                (v) => togglePref("commentNotifications", v)
              )}
              {renderSwitchRow(
                "Direct Messages",
                "New messages in your inbox",
                prefs.dmNotifications,
                (v) => togglePref("dmNotifications", v)
              )}
            </View>
          ) : prefs ? (
            <View className="gap-2">
              {renderSwitchRow(
                "Private Profile",
                "Approve followers before they see your posts",
                prefs.privateProfile,
                (v) => togglePref("privateProfile", v)
              )}
              {renderSwitchRow(
                "Show Online Status",
                "Let people see when you are active",
                prefs.showOnlineStatus,
                (v) => togglePref("showOnlineStatus", v)
              )}
              {renderSwitchRow(
                "Searchable Profile",
                "Allow your profile to appear in Explore search",
                prefs.searchable,
                (v) => togglePref("searchable", v)
              )}

              <View className="mt-4 gap-2">
                <Text className="text-sm font-medium text-foreground dark:text-foreground-dark">
                  Who can send you DMs?
                </Text>
                <View className="flex-row gap-2">
                  {(["everyone", "followers", "nobody"] as const).map((opt) => {
                    const active = prefs.dmPermission === opt;
                    return (
                      <Pressable
                        key={opt}
                        onPress={() => setDmPermission(opt)}
                        className={cn(
                          "flex-1 items-center rounded-xl border py-2.5",
                          active
                            ? "border-primary bg-primary/15"
                            : "border-border dark:border-border-dark bg-card dark:bg-card-dark"
                        )}
                      >
                        <Text
                          className={cn(
                            "text-xs font-semibold capitalize",
                            active
                              ? "text-primary"
                              : "text-foreground dark:text-foreground-dark"
                          )}
                        >
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
