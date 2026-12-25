import React, { useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { ArrowLeft, Eye, EyeOff, Lock } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import {
  calculatePasswordStrength,
  getStrengthLabel,
} from "@/lib/utils/passwordValidation";
import { useAuth } from "@/providers/AuthProvider";
import { cn } from "@/lib/utils";

/**
 * Phase 2 — 1-to-1 mobile refactor of twttr-clone-central/src/pages/ResetPassword.tsx.
 */
export default function ResetPasswordScreen() {
  const { isAuthenticated, updatePassword } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(
    () => calculatePasswordStrength(password),
    [password]
  );
  const strengthMeta = getStrengthLabel(strength);

  const canReset = isAuthenticated;

  const handleSubmit = async () => {
    if (password.length < 8) {
      Alert.alert("Password too short", "Use at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      const res = await updatePassword(password);
      if (!res.ok) {
        Alert.alert("Could not update password", res.message);
        return;
      }
      Alert.alert("Password updated", res.message);
      router.replace("/");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-featured-bg">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center px-6 py-6"
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/auth"))}
            className="mb-6 h-9 w-9 items-center justify-center rounded-full border border-featured-border active:opacity-70"
          >
            <ArrowLeft size={18} color="#e8dec8" />
          </Pressable>

          <View className="rounded-2xl border border-featured-border bg-[#111111] p-6 gap-5">
            <View>
              <Text className="text-[11px] font-semibold uppercase tracking-[0.22em] text-featured-gold">
                Account Recovery
              </Text>
              <Text className="mt-1.5 text-2xl font-bold text-featured-fg">
                Set a new password
              </Text>
              <Text className="mt-1 text-sm text-[#a8a29e]">
                Choose a strong password for your Postrama account.
              </Text>
            </View>

            {!canReset ? (
              <View className="gap-4">
                <Text className="text-sm text-destructive">
                  This reset link is invalid or has expired.
                </Text>
                <Button onPress={() => router.replace("/auth")}>
                  Back to sign in
                </Button>
              </View>
            ) : (
              <View className="gap-4">
                <View>
                  <Text className="mb-1.5 text-[10px] uppercase tracking-[0.22em] text-[#a8a29e]">
                    New password
                  </Text>
                  <View className="flex-row items-center rounded-xl border border-[#2a2a2a] bg-black px-3.5 py-2.5 gap-2">
                    <Lock size={16} color="#a8a29e" />
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="••••••••"
                      placeholderTextColor="#5a5a5a"
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      className="flex-1 text-sm text-featured-fg"
                    />
                    <Pressable onPress={() => setShowPassword((v) => !v)}>
                      {showPassword ? (
                        <EyeOff size={16} color="#a8a29e" />
                      ) : (
                        <Eye size={16} color="#a8a29e" />
                      )}
                    </Pressable>
                  </View>

                  {password.length > 0 && (
                    <View className="mt-2 gap-1">
                      <View className="flex-row justify-between">
                        <Text className="text-[11px] text-[#a8a29e]">
                          Strength
                        </Text>
                        <Text className={cn("text-[11px] font-semibold", strengthMeta.colorClass)}>
                          {strengthMeta.label}
                        </Text>
                      </View>
                      <View className="h-1.5 w-full overflow-hidden rounded-full bg-[#262626]">
                        <View
                          className={cn("h-full", strengthMeta.barClass)}
                          style={{ width: `${strength}%` }}
                        />
                      </View>
                    </View>
                  )}
                </View>

                <View>
                  <Text className="mb-1.5 text-[10px] uppercase tracking-[0.22em] text-[#a8a29e]">
                    Confirm new password
                  </Text>
                  <View className="flex-row items-center rounded-xl border border-[#2a2a2a] bg-black px-3.5 py-2.5 gap-2">
                    <Lock size={16} color="#a8a29e" />
                    <TextInput
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="••••••••"
                      placeholderTextColor="#5a5a5a"
                      secureTextEntry={!showConfirm}
                      autoCapitalize="none"
                      className="flex-1 text-sm text-featured-fg"
                    />
                    <Pressable onPress={() => setShowConfirm((v) => !v)}>
                      {showConfirm ? (
                        <EyeOff size={16} color="#a8a29e" />
                      ) : (
                        <Eye size={16} color="#a8a29e" />
                      )}
                    </Pressable>
                  </View>
                </View>

                <Button
                  onPress={handleSubmit}
                  loading={loading}
                  className="py-3.5"
                >
                  Update password
                </Button>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
