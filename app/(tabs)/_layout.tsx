import { Tabs } from "expo-router";
import { useWindowDimensions } from "react-native";

import { BottomTabBar } from "../../components/ui/BottomTabBar";
import { useCurrentUser } from "../../hooks/useCurrentUser";

const DESKTOP_BREAKPOINT = 768;

export default function TabsLayout() {
  useCurrentUser();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP_BREAKPOINT;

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
      <Tabs.Screen name="jobs" options={{ title: "Jobs" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}

