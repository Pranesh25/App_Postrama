import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

export default function NotFoundScreen() {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <Text style={styles.code}>404</Text>
        <Text style={styles.sub}>Oops! Page not found</Text>
        <Pressable
          onPress={() => router.replace("/")}
          style={({ pressed }) => [styles.btn, pressed && { opacity: 0.75 }]}
        >
          <Text style={styles.btnText}>Return to Home</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0b0b0c",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
  },
  code: {
    fontSize: 52,
    fontWeight: "800",
    color: "#f5f0e6",
  },
  sub: {
    fontSize: 18,
    color: "#a39d94",
    marginBottom: 6,
  },
  btn: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: "#fa8231",
  },
  btnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#ffffff",
  },
});
