import React from "react";
import { useLocalSearchParams } from "expo-router";
import { ProfileView } from "@/components/profile/ProfileView";

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return <ProfileView username={username || ""} showBack />;
}
