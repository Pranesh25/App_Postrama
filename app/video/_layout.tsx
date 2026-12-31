import React from "react";
import { Stack } from "expo-router";

export default function VideoLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "none",
        contentStyle: {
          backgroundColor: "#000000",
        },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="[videoId]" />
      <Stack.Screen name="reels" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="upload" />
      <Stack.Screen name="channel/[username]" />
    </Stack>
  );
}
