import { Tabs } from "expo-router";
import { useWindowDimensions } from "react-native";

import { BottomTabBar } from "../../components/ui/BottomTabBar";
import { DesktopSidebar } from "../../components/ui/DesktopSidebar";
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
          return (
            <DesktopSidebar
              activeRoute={props.state.routes[props.state.index]?.name ?? "index"}
            />
          );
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

