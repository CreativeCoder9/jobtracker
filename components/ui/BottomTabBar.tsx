import { MaterialIcons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius } from "../../constants/theme";

type TabConfig = {
  key: "index" | "discover" | "jobs" | "profile";
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  href: string;
};

const tabs: TabConfig[] = [
  { key: "index", label: "Dashboard", icon: "dashboard", href: "/(tabs)" },
  { key: "discover", label: "Discover", icon: "search", href: "/(tabs)/discover" },
  { key: "jobs", label: "Jobs", icon: "work-outline", href: "/(tabs)/jobs" },
  { key: "profile", label: "Profile", icon: "person", href: "/(tabs)/profile" },
];

export function BottomTabBar({ state }: BottomTabBarProps) {
  const currentRouteName = state.routes[state.index]?.name;

  return (
    <View style={styles.wrapper}>
      <View style={styles.inner}>
        {tabs.map((tab) => {
          const active = currentRouteName === tab.key;

          return (
            <Pressable
              accessibilityRole="button"
              key={tab.key}
              onPress={() => router.navigate(tab.href as never)}
              style={({ pressed }) => [
                styles.tab,
                active && styles.activeTab,
                pressed && styles.pressed,
              ]}
            >
              <MaterialIcons color={active ? colors.surfaceContainerLowest : colors.onSurfaceVariant} name={tab.icon} size={20} />
              <Text style={[styles.label, active && styles.activeLabel]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: "rgba(255,255,255,0.8)",
    borderTopColor: "rgba(28,27,27,0.1)",
    borderTopWidth: 1,
    paddingBottom: 12,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  inner: {
    alignSelf: "center",
    maxWidth: 1024,
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  tab: {
    alignItems: "center",
    borderRadius: radius.full,
    flex: 1,
    gap: 2,
    justifyContent: "center",
    marginHorizontal: 4,
    minHeight: 52,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  activeTab: {
    backgroundColor: colors.primary,
  },
  label: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  activeLabel: {
    color: colors.surfaceContainerLowest,
  },
  pressed: {
    opacity: 0.85,
  },
});
