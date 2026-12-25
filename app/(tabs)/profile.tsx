import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { User as UserIcon } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ProfileView } from "@/components/profile/ProfileView";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";

export default function MyProfileTab() {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated || !user?.profile?.username) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background dark:bg-background-dark px-8 gap-3">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/15">
          <UserIcon size={26} color="#fa8231" />
        </View>
        <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
          Your Profile
        </Text>
        <Text className="text-center text-sm text-muted-foreground dark:text-muted-foreground-dark">
          Sign in to view your posts, bio, followers, and profile settings.
        </Text>
        <Button
          onPress={() =>
            router.push({ pathname: "/auth", params: { next: "/(tabs)/profile" } })
          }
          className="mt-2 px-8"
        >
          Sign In
        </Button>
      </SafeAreaView>
    );
  }

  return <ProfileView username={user.profile.username} showBack={false} />;
}
