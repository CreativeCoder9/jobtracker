import { useAuth } from "@clerk/clerk-expo";
import { Redirect, Tabs } from "expo-router";
import { useWindowDimensions } from "react-native";

import { BottomTabBar } from "../../components/ui/BottomTabBar";
import { DesktopSidebar } from "../../components/ui/DesktopSidebar";
import { useCurrentUser } from "../../hooks/useCurrentUser";

const DESKTOP_BREAKPOINT = 768;

export default function TabsLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  useCurrentUser();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP_BREAKPOINT;

  if (!isLoaded) {
    return null;
  }

  if (!isSignedIn) {
    return <Redirect href={"/(auth)/sign-in" as never} />;
  }

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => {
        if (isDesktop) {
          return null;
        }
        return <BottomTabBar {...props} />;
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="discover" options={{ title: "Discover" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}

