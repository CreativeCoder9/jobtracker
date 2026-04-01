import { Tabs } from "expo-router";

import { BottomTabBar } from "../../components/ui/BottomTabBar";
import { useCurrentUser } from "../../hooks/useCurrentUser";

export default function TabsLayout() {
  useCurrentUser();

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <BottomTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="discover" options={{ title: "Discover" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
