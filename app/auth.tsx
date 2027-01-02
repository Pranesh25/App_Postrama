import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Eye,
  EyeOff,
  Gift,
  Lock,
  Mail,
  User,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AuthDoodleBackdrop,
  CtaSparkle,
  GoogleLogo,
  HighlighterSwoosh,
  ScribbleRing,
  WavyUnderline,
} from "@/components/auth/AuthDoodles";
import {
  getRememberMePreference,
  setRememberMePreference,
} from "@/integrations/supabase/client";
import { savePendingReferralCode } from "@/lib/auth/authRepository";
import { useAuth } from "@/providers/AuthProvider";
import { sanitizeNextPath } from "@/lib/utils/authRedirect";
import {
  calculatePasswordStrength,
  getStrengthLabel,
  signInSchema,
  signUpSchema,
} from "@/lib/utils/passwordValidation";
import { cn } from "@/lib/utils";

const USE_NATIVE_DRIVER = Platform.OS !== "web";
const POSTRAMA_LOGO = require("../assets/postrama-logo.png");

/**
 * Noir Sketchbook × Zine Doodles Hybrid Auth screen.
 * Uses pure StyleSheet for frame-0 SSR stability + crisp react-native-svg doodles.
 */
export default function AuthScreen() {
  const { next, ref } = useLocalSearchParams<{ next?: string; ref?: string }>();
  const safeNext = sanitizeNextPath(next);
  const {
    signIn,
    signInWithGoogle,
    signUp,
    cancelDeletion,
    requestReset,
    isAuthenticated,
  } = useAuth();

  const [isSignUp, setIsSignUp] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() => getRememberMePreference());
  const [installPromptEvent, setInstallPromptEvent] = useState<any>(null);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [isStandalonePwa, setIsStandalonePwa] = useState(false);
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>("email");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formNotice, setFormNotice] = useState<{
    kind: "error" | "info";
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Spring-animated Sign In / Sign Up pill slider
  const [toggleW, setToggleW] = useState(0);
  const pillAnim = useRef(new Animated.Value(0)).current;

  // Forgot password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [showBack, setShowBack] = useState(false);

  // Check router.canGoBack() after mount to stay SSR/first-render safe.
  useEffect(() => {
    try {
      setShowBack(Boolean(next) && router.canGoBack());
    } catch {
      setShowBack(false);
    }
  }, [next]);

  useEffect(() => {
    if (ref && typeof ref === "string") {
      savePendingReferralCode(ref).catch(() => {});
      setIsSignUp(true);
    }
  }, [ref]);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(safeNext as "/");
    }
  }, [isAuthenticated, safeNext]);

  useEffect(() => {
    Animated.spring(pillAnim, {
      toValue: isSignUp ? 1 : 0,
      friction: 8,
      tension: 85,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [isSignUp, pillAnim]);

  const strength = useMemo(
    () => calculatePasswordStrength(password),
    [password]
  );
  const strengthMeta = getStrengthLabel(strength);

  const showNotice = (kind: "error" | "info", title: string, message?: string) => {
    const text = message ? `${title}: ${message}` : title;
    setFormNotice({ kind, text });
    if (Platform.OS !== "web") {
      Alert.alert(title, message);
    }
  };

  const switchMode = (nextSignUp: boolean) => {
    setIsSignUp(nextSignUp);
    setErrors({});
    setFormNotice(null);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirm(false);
    setAcceptTerms(false);
  };

  const handleSubmit = async () => {
    setErrors({});
    setFormNotice(null);

    if (isSignUp) {
      const parsed = signUpSchema.safeParse({
        username: username.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        acceptTerms,
      });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "form");
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        }
        setErrors(nextErrors);
        return;
      }

      setSubmitting(true);
      try {
        const res = await signUp({
          username: parsed.data.username,
          email: parsed.data.email,
          password: parsed.data.password,
          next: safeNext,
        });

        if (res.alreadyExists) {
          switchMode(false);
          setEmail(parsed.data.email);
          showNotice("info", "Account already exists", res.message);
          return;
        }
        if (!res.ok) {
          showNotice("error", "Sign up failed", res.message || "Could not create account");
          return;
        }
        if (res.needsEmailVerification) {
          switchMode(false);
          showNotice("info", "Check your email", res.message);
          return;
        }
        router.replace(safeNext as "/");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsed = signInSchema.safeParse({
      email: email.trim(),
      password,
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      setRememberMePreference(rememberMe);
      const res = await signIn(parsed.data.email, parsed.data.password);
      if (res.pendingDeletionDate) {
        Alert.alert(
          "Account pending deletion",
          `Your account is scheduled for permanent deletion on ${res.pendingDeletionDate}. Restore it now?`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Restore account",
              onPress: async () => {
                const restored = await cancelDeletion();
                if (restored.ok) {
                  router.replace(safeNext as "/");
                } else {
                  Alert.alert("Restore failed", restored.message);
                }
              },
            },
          ]
        );
        return;
      }

      if (!res.ok) {
        showNotice("error", "Sign in failed", res.message || "Invalid credentials");
        return;
      }

      router.replace(safeNext as "/");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async () => {
    const trimmed = forgotEmail.trim();
    if (!trimmed || !/^\S+@\S+\.\S+$/.test(trimmed)) {
      showNotice("error", "Enter a valid email");
      return;
    }
    setForgotLoading(true);
    try {
      const res = await requestReset(trimmed);
      if (!res.ok) {
        showNotice("error", "Could not send reset link", res.message);
        return;
      }
      showNotice("info", "Reset link sent", res.message);
      setForgotOpen(false);
      setForgotEmail("");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormNotice(null);
    setGoogleLoading(true);
    try {
      const res = await signInWithGoogle(safeNext);
      if (!res.ok) {
        showNotice(
          "error",
          "Google sign in failed",
          res.message || "Could not start Google sign-in."
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalonePwa(Boolean(standalone));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const onAppInstalled = () => {
      setIsStandalonePwa(true);
      setInstallPromptEvent(null);
      setInstallModalOpen(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleConfirmInstallPwa = async () => {
    if (!installPromptEvent) {
      setInstallModalOpen(false);
      return;
    }
    try {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice?.outcome === "accepted") {
        setIsStandalonePwa(true);
        setInstallMessage("Postrama Web App added to your home screen!");
      }
      setInstallPromptEvent(null);
    } catch {
      setInstallMessage("Could not open the install prompt. Use your browser menu → Add to Home Screen.");
    } finally {
      setInstallModalOpen(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const halfPill = toggleW > 0 ? (toggleW - 8) / 2 : 0;
  const pillTranslateX = pillAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, halfPill],
  });

  return (
    <SafeAreaView style={styles.root}>
      {/* Animated hand-drawn doodle backdrop */}
      <AuthDoodleBackdrop />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.column}>
            {/* Back button — only shown when navigated from another screen */}
            {showBack ? (
              <Pressable
                onPress={handleBack}
                style={({ pressed }) => [
                  styles.backBtn,
                  pressed && { opacity: 0.7 },
                ]}
                accessibilityLabel="Back"
              >
                <ArrowLeft size={18} color="#e8dec8" />
              </Pressable>
            ) : null}

            {/* Brand Hero */}
            <View style={styles.hero}>
              <View style={styles.logoWrap}>
                <ScribbleRing size={72} />
                <View style={styles.logoCircle}>
                  <Image
                    source={POSTRAMA_LOGO}
                    style={styles.logoImg}
                    resizeMode="contain"
                  />
                </View>
              </View>

              <View style={styles.wordmarkWrap}>
                <Text style={styles.wordmark}>
                  Post<Text style={styles.accentText}>rama</Text>
                </Text>
                <HighlighterSwoosh width={142} />
              </View>

              <View style={styles.headlineRow}>
                <Text style={styles.headline}>
                  {isSignUp ? "Hey, " : "Welcome "}
                </Text>
                <View style={styles.headlineAccentWrap}>
                  <Text style={styles.headline}>
                    {isSignUp ? "creator!" : "back!"}
                  </Text>
                  <WavyUnderline width={isSignUp ? 98 : 74} />
                </View>
              </View>

              <Text style={styles.subtitle}>
                Quiet feeds, real threads & doodles.
              </Text>

              {ref ? (
                <View style={styles.referralPill}>
                  <Gift size={14} color="#c8a34b" />
                  <Text style={styles.referralText}>
                    Referral code applied: {ref}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Zine Card with subtle gold hard-offset shadow */}
            <View style={styles.cardOuter}>
              <View style={styles.cardOffsetShadow} />
              <View style={styles.card}>
                {/* Spring-animated Pill Toggle */}
                <View
                  style={styles.toggleTrack}
                  onLayout={(e) => setToggleW(e.nativeEvent.layout.width)}
                >
                  {halfPill > 0 ? (
                    <Animated.View
                      style={[
                        styles.togglePill,
                        {
                          width: halfPill,
                          transform: [{ translateX: pillTranslateX }],
                        },
                      ]}
                    />
                  ) : null}

                  <Pressable
                    onPress={() => switchMode(false)}
                    style={styles.toggleBtn}
                  >
                    <Text
                      style={[
                        styles.toggleLabel,
                        !isSignUp && styles.toggleLabelActive,
                      ]}
                    >
                      Sign In
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => switchMode(true)}
                    style={styles.toggleBtn}
                  >
                    <Text
                      style={[
                        styles.toggleLabel,
                        isSignUp && styles.toggleLabelActive,
                      ]}
                    >
                      Sign Up
                    </Text>
                  </Pressable>
                </View>

                {/* Form Fields */}
                <View style={styles.formGap}>
                  {isSignUp ? (
                    <View>
                      <Text style={styles.label}>Username</Text>
                      <View
                        style={[
                          styles.inputCapsule,
                          focusedField === "username" && styles.inputFocused,
                        ]}
                      >
                        <User
                          size={16}
                          color={
                            focusedField === "username" ? "#fa8231" : "#8f8a84"
                          }
                        />
                        <TextInput
                          value={username}
                          onChangeText={setUsername}
                          onFocus={() => setFocusedField("username")}
                          onBlur={() => setFocusedField(null)}
                          placeholder="your_handle"
                          placeholderTextColor="#5a5652"
                          autoCapitalize="none"
                          autoCorrect={false}
                          style={styles.input}
                        />
                      </View>
                      {errors.username ? (
                        <Text style={styles.errorText}>{errors.username}</Text>
                      ) : null}
                    </View>
                  ) : null}

                  <View>
                    <Text style={styles.label}>Email</Text>
                    <View
                      style={[
                        styles.inputCapsule,
                        focusedField === "email" && styles.inputFocused,
                      ]}
                    >
                      <Mail
                        size={16}
                        color={focusedField === "email" ? "#fa8231" : "#8f8a84"}
                      />
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        onFocus={() => setFocusedField("email")}
                        onBlur={() => setFocusedField(null)}
                        placeholder={
                          Platform.OS === "web" &&
                          typeof window !== "undefined" &&
                          window.location.hostname.includes("workers.dev")
                            ? "test1@gmail.com"
                            : "you@example.com"
                        }
                        placeholderTextColor="#5a5652"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={styles.input}
                      />
                    </View>
                    {errors.email ? (
                      <Text style={styles.errorText}>{errors.email}</Text>
                    ) : null}
                  </View>

                  <View>
                    <Text style={styles.label}>Password</Text>
                    <View
                      style={[
                        styles.inputCapsule,
                        focusedField === "password" && styles.inputFocused,
                      ]}
                    >
                      <Lock
                        size={16}
                        color={
                          focusedField === "password" ? "#fa8231" : "#8f8a84"
                        }
                      />
                      <TextInput
                        value={password}
                        onChangeText={setPassword}
                        onFocus={() => setFocusedField("password")}
                        onBlur={() => setFocusedField(null)}
                        placeholder={
                          Platform.OS === "web" &&
                          typeof window !== "undefined" &&
                          window.location.hostname.includes("workers.dev")
                            ? "1234567890"
                            : "••••••••"
                        }
                        placeholderTextColor="#5a5652"
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        style={styles.input}
                      />
                      <Pressable
                        onPress={() => setShowPassword((v) => !v)}
                        hitSlop={8}
                      >
                        {showPassword ? (
                          <EyeOff size={16} color="#8f8a84" />
                        ) : (
                          <Eye size={16} color="#8f8a84" />
                        )}
                      </Pressable>
                    </View>
                    {errors.password ? (
                      <Text style={styles.errorText}>{errors.password}</Text>
                    ) : null}

                    {isSignUp && password.length > 0 ? (
                      <View style={styles.strengthWrap}>
                        <View style={styles.strengthRow}>
                          <Text style={styles.strengthMuted}>
                            Password strength
                          </Text>
                          <Text
                            className={cn(
                              "text-[11px] font-semibold",
                              strengthMeta.colorClass
                            )}
                          >
                            {strengthMeta.label}
                          </Text>
                        </View>
                        <View style={styles.strengthTrack}>
                          <View
                            className={cn("h-full", strengthMeta.barClass)}
                            style={{ width: `${strength}%` }}
                          />
                        </View>
                      </View>
                    ) : null}
                  </View>

                  {isSignUp ? (
                    <>
                      <View>
                        <Text style={styles.label}>Confirm Password</Text>
                        <View
                          style={[
                            styles.inputCapsule,
                            focusedField === "confirm" && styles.inputFocused,
                          ]}
                        >
                          <Lock
                            size={16}
                            color={
                              focusedField === "confirm" ? "#fa8231" : "#8f8a84"
                            }
                          />
                          <TextInput
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            onFocus={() => setFocusedField("confirm")}
                            onBlur={() => setFocusedField(null)}
                            placeholder={
                          Platform.OS === "web" &&
                          typeof window !== "undefined" &&
                          window.location.hostname.includes("workers.dev")
                            ? "1234567890"
                            : "••••••••"
                        }
                            placeholderTextColor="#5a5652"
                            secureTextEntry={!showConfirm}
                            autoCapitalize="none"
                            style={styles.input}
                          />
                          <Pressable
                            onPress={() => setShowConfirm((v) => !v)}
                            hitSlop={8}
                          >
                            {showConfirm ? (
                              <EyeOff size={16} color="#8f8a84" />
                            ) : (
                              <Eye size={16} color="#8f8a84" />
                            )}
                          </Pressable>
                        </View>
                        {errors.confirmPassword ? (
                          <Text style={styles.errorText}>
                            {errors.confirmPassword}
                          </Text>
                        ) : null}
                      </View>

                      <Pressable
                        onPress={() => setAcceptTerms((v) => !v)}
                        style={styles.termsRow}
                      >
                        <View
                          style={[
                            styles.checkbox,
                            acceptTerms && styles.checkboxChecked,
                          ]}
                        >
                          {acceptTerms ? (
                            <Check size={13} color="#ffffff" />
                          ) : null}
                        </View>
                        <Text style={styles.termsText}>
                          I accept Postrama's Terms of Service and Privacy Policy.
                        </Text>
                      </Pressable>
                      {errors.acceptTerms ? (
                        <Text style={[styles.errorText, { marginTop: -8 }]}>
                          {errors.acceptTerms}
                        </Text>
                      ) : null}
                    </>
                  ) : null}

                  {!isSignUp ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginTop: 2,
                      }}
                    >
                      <Pressable
                        onPress={() => {
                          setRememberMe((prev) => {
                            const next = !prev;
                            setRememberMePreference(next);
                            return next;
                          });
                        }}
                        style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                      >
                        <View
                          style={[
                            styles.checkbox,
                            rememberMe && styles.checkboxChecked,
                          ]}
                        >
                          {rememberMe ? <Check size={13} color="#ffffff" /> : null}
                        </View>
                        <Text style={{ fontSize: 12.5, color: "#c9c3bb", fontWeight: "600" }}>
                          Keep me signed in
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          setForgotEmail(email);
                          setForgotOpen(true);
                        }}
                        style={({ pressed }) => [
                          styles.forgotBtn,
                          pressed && { opacity: 0.7 },
                        ]}
                      >
                        <Text style={styles.forgotText}>Forgot password?</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {/* Inline status / error banner (visible on web & native) */}
                  {formNotice ? (
                    <View
                      accessibilityRole="alert"
                      style={[
                        styles.noticeBanner,
                        formNotice.kind === "error"
                          ? styles.noticeError
                          : styles.noticeInfo,
                      ]}
                    >
                      <Text
                        style={[
                          styles.noticeText,
                          formNotice.kind === "error"
                            ? styles.noticeErrorText
                            : styles.noticeInfoText,
                        ]}
                      >
                        {formNotice.text}
                      </Text>
                    </View>
                  ) : null}

                  {/* Primary CTA with sparkle accent */}
                  <View style={styles.ctaWrap}>
                    <Pressable
                      onPress={handleSubmit}
                      disabled={submitting}
                      style={({ pressed }) => [
                        styles.ctaBtn,
                        pressed && { transform: [{ scale: 0.985 }], opacity: 0.92 },
                        submitting && { opacity: 0.7 },
                      ]}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Text style={styles.ctaText}>
                            {isSignUp ? "Create account" : "Let's go"}
                          </Text>
                          <ArrowRight size={17} color="#ffffff" strokeWidth={2.5} />
                        </>
                      )}
                    </Pressable>
                    <View style={styles.ctaSparkle} pointerEvents="none">
                      <CtaSparkle />
                    </View>
                  </View>

                  {/* Sketchy "or" divider */}
                  <View style={styles.orRow}>
                    <View style={styles.orLine} />
                    <Text style={styles.orText}>or</Text>
                    <View style={styles.orLine} />
                  </View>

                  {/* Continue with Google */}
                  <Pressable
                    onPress={handleGoogleSignIn}
                    disabled={googleLoading || submitting}
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Google"
                    style={({ pressed }) => [
                      styles.googleBtn,
                      pressed && {
                        transform: [{ scale: 0.985 }],
                        borderColor: "#c8a34b",
                      },
                      (googleLoading || submitting) && { opacity: 0.65 },
                    ]}
                  >
                    {googleLoading ? (
                      <ActivityIndicator size="small" color="#f5f0e6" />
                    ) : (
                      <>
                        <GoogleLogo size={18} />
                        <Text style={styles.googleText}>
                          Continue with Google
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Footer — Download Web App (asks permission before installing PWA) */}
            <View style={styles.footer}>
              {Platform.OS === "web" && !isStandalonePwa ? (
                <Pressable
                  onPress={() => {
                    setInstallMessage(null);
                    setInstallModalOpen(true);
                  }}
                  style={({ pressed }) => [
                    styles.guestBtn,
                    {
                      paddingHorizontal: 18,
                      paddingVertical: 10,
                      borderRadius: 999,
                      borderWidth: 1.2,
                      borderColor: "#c8a34b",
                      backgroundColor: "rgba(200,163,75,0.12)",
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Download size={15} color="#c8a34b" />
                  <Text style={[styles.guestText, { color: "#f5f0e6" }]}>
                    Download Web App
                  </Text>
                </Pressable>
              ) : null}
              {installMessage ? (
                <Text style={{ fontSize: 12, color: "#c8a34b", textAlign: "center", marginTop: 4 }}>
                  {installMessage}
                </Text>
              ) : null}

              <Modal
                visible={installModalOpen}
                transparent
                animationType="fade"
                onRequestClose={() => setInstallModalOpen(false)}
              >
                <Pressable
                  onPress={() => setInstallModalOpen(false)}
                  style={{
                    flex: 1,
                    backgroundColor: "rgba(0,0,0,0.82)",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 20,
                  }}
                >
                  <Pressable
                    onPress={() => {}}
                    style={{
                      width: "100%",
                      maxWidth: 340,
                      borderRadius: 20,
                      borderWidth: 1.5,
                      borderColor: "#c8a34b",
                      backgroundColor: "#131315",
                      padding: 22,
                      gap: 12,
                    }}
                  >
                    <Text style={{ fontSize: 18, fontWeight: "800", color: "#f5f0e6" }}>
                      Install Postrama Web App?
                    </Text>
                    {installPromptEvent ? (
                      <Text style={{ fontSize: 13, color: "#c9c3bb", lineHeight: 19 }}>
                        May we add the Postrama Web App directly to your phone's home screen?
                      </Text>
                    ) : (
                      <Text style={{ fontSize: 13, color: "#c9c3bb", lineHeight: 19 }}>
                        To add Postrama to your home screen, open your browser's{" "}
                        <Text style={{ color: "#fa8231", fontWeight: "700" }}>Share / Menu</Text>{" "}
                        button and tap{" "}
                        <Text style={{ color: "#fa8231", fontWeight: "700" }}>
                          "Add to Home Screen"
                        </Text>
                        .
                      </Text>
                    )}
                    <View style={{ flexDirection: "row", gap: 10, justifyContent: "flex-end", marginTop: 6 }}>
                      <Pressable
                        onPress={() => setInstallModalOpen(false)}
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: "#2e2c2a",
                        }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#c9c3bb" }}>
                          Not now
                        </Text>
                      </Pressable>
                      {installPromptEvent ? (
                        <Pressable
                          onPress={() => void handleConfirmInstallPwa()}
                          style={{
                            paddingHorizontal: 16,
                            paddingVertical: 10,
                            borderRadius: 10,
                            backgroundColor: "#fa8231",
                          }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: "800", color: "#111111" }}>
                            Allow & Install
                          </Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => setInstallModalOpen(false)}
                          style={{
                            paddingHorizontal: 16,
                            paddingVertical: 10,
                            borderRadius: 10,
                            backgroundColor: "#fa8231",
                          }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: "800", color: "#111111" }}>
                            Got it
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  </Pressable>
                </Pressable>
              </Modal>
              <View style={styles.legalLinksRow}>
                {(
                  [
                    { label: "Landing", path: "/landing" },
                    { label: "Terms", path: "/terms" },
                    { label: "Privacy", path: "/privacy" },
                    { label: "Guidelines", path: "/guidelines" },
                    { label: "About", path: "/about" },
                    { label: "Contact", path: "/contact" },
                  ] as const
                ).map((item, idx, arr) => (
                  <React.Fragment key={item.path}>
                    <Pressable
                      onPress={() => router.push(item.path)}
                      accessibilityRole="link"
                      style={({ pressed }) => pressed && { opacity: 0.7 }}
                    >
                      <Text style={styles.legalLinkText}>{item.label}</Text>
                    </Pressable>
                    {idx < arr.length - 1 ? (
                      <Text style={styles.legalText}>·</Text>
                    ) : null}
                  </React.Fragment>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal
        visible={forgotOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset your password</Text>
            <Text style={styles.modalSub}>
              Enter your email and we'll send you a secure link to set a new password.
            </Text>

            <TextInput
              value={forgotEmail}
              onChangeText={setForgotEmail}
              placeholder="you@example.com"
              placeholderTextColor="#5a5652"
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.modalInput}
            />

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setForgotOpen(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleForgotSubmit}
                disabled={forgotLoading}
                style={[styles.modalSendBtn, forgotLoading && { opacity: 0.7 }]}
              >
                {forgotLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.modalSendText}>Send reset link</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0b0b0c",
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 20,
  },
  column: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  backBtn: {
    marginBottom: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#2e2c2a",
    backgroundColor: "rgba(19,19,21,0.85)",
  },
  hero: {
    alignItems: "center",
    marginBottom: 14,
  },
  logoWrap: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  logoCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#000000",
    borderWidth: 1,
    borderColor: "rgba(250,130,49,0.28)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  wordmarkWrap: {
    alignItems: "center",
    marginBottom: 6,
  },
  wordmark: {
    fontSize: 25,
    fontWeight: "800",
    color: "#f5f0e6",
    letterSpacing: -0.5,
  },
  accentText: {
    color: "#fa8231",
  },
  headlineRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
  },
  headlineAccentWrap: {
    alignItems: "center",
  },
  headline: {
    fontSize: 23,
    fontWeight: "800",
    color: "#f5f0e6",
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#9e9890",
    textAlign: "center",
  },
  referralPill: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(200,163,75,0.4)",
    backgroundColor: "rgba(200,163,75,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  referralText: {
    fontSize: 12,
    color: "#c8a34b",
    fontWeight: "600",
  },
  cardOuter: {
    position: "relative",
    marginBottom: 14,
  },
  cardOffsetShadow: {
    position: "absolute",
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    borderRadius: 24,
    backgroundColor: "rgba(200, 163, 75, 0.22)",
    borderWidth: 1.5,
    borderColor: "rgba(200, 163, 75, 0.45)",
  },
  card: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "#2e2c2a",
    backgroundColor: "#131315",
    padding: 16,
  },
  toggleTrack: {
    position: "relative",
    flexDirection: "row",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#262523",
    backgroundColor: "#0a0a0b",
    padding: 4,
    marginBottom: 14,
  },
  togglePill: {
    position: "absolute",
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 999,
    backgroundColor: "#fa8231",
  },
  toggleBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    zIndex: 1,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#9e9890",
  },
  toggleLabelActive: {
    color: "#ffffff",
    fontWeight: "700",
  },
  formGap: {
    gap: 14,
  },
  label: {
    marginBottom: 6,
    fontSize: 10.5,
    fontWeight: "600",
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "#9e9890",
    marginLeft: 4,
  },
  inputCapsule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1.3,
    borderColor: "#2a2826",
    backgroundColor: "#0a0a0b",
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 13 : 10,
  },
  inputFocused: {
    borderColor: "#fa8231",
    backgroundColor: "#0f0c0a",
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#f5f0e6",
    paddingVertical: 0,
  },
  errorText: {
    marginTop: 5,
    marginLeft: 4,
    fontSize: 12,
    color: "#e8a87c",
  },
  noticeBanner: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeError: {
    borderColor: "rgba(239,68,68,0.45)",
    backgroundColor: "rgba(239,68,68,0.12)",
  },
  noticeInfo: {
    borderColor: "rgba(200,163,75,0.45)",
    backgroundColor: "rgba(200,163,75,0.12)",
  },
  noticeText: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: "600",
  },
  noticeErrorText: {
    color: "#fca5a5",
  },
  noticeInfoText: {
    color: "#e8dec8",
  },
  strengthWrap: {
    marginTop: 8,
    gap: 4,
  },
  strengthRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  strengthMuted: {
    fontSize: 11,
    color: "#9e9890",
  },
  strengthTrack: {
    height: 6,
    width: "100%",
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#262626",
  },
  termsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#5a5652",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    borderColor: "#fa8231",
    backgroundColor: "#fa8231",
  },
  termsText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    color: "#9e9890",
  },
  forgotBtn: {
    alignSelf: "flex-end",
    marginTop: -4,
  },
  forgotText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#c8a34b",
  },
  ctaWrap: {
    position: "relative",
    marginTop: 4,
  },
  ctaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "#1f140d",
    backgroundColor: "#fa8231",
    paddingVertical: 14,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: 0.2,
  },
  ctaSparkle: {
    position: "absolute",
    top: -12,
    right: -10,
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 2,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#282624",
  },
  orText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#8f8a84",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 999,
    borderWidth: 1.3,
    borderColor: "#2e2c2a",
    backgroundColor: "#0a0a0b",
    paddingVertical: 12,
  },
  googleText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#f5f0e6",
  },
  footer: {
    alignItems: "center",
    gap: 8,
  },
  guestBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  guestText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#c8c2b8",
  },
  legalText: {
    fontSize: 11,
    color: "#6b6660",
    letterSpacing: 0.4,
  },
  legalLinksRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 6,
    paddingBottom: 14,
  },
  legalLinkText: {
    fontSize: 12.5,
    color: "#9e9890",
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  modalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.78)",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#2e2c2a",
    backgroundColor: "#131315",
    padding: 20,
    gap: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#f5f0e6",
  },
  modalSub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: "#9e9890",
  },
  modalInput: {
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: "#2a2826",
    backgroundColor: "#0a0a0b",
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#f5f0e6",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  modalCancelBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2e2c2a",
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  modalCancelText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#c8c2b8",
  },
  modalSendBtn: {
    borderRadius: 999,
    backgroundColor: "#fa8231",
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  modalSendText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#ffffff",
  },
});
