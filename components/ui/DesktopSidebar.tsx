import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

type DesktopSidebarProps = {
    activeRoute: string;
};

export function DesktopSidebar({ activeRoute }: DesktopSidebarProps) {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.sidebar, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
            {/* Brand */}
            <View style={styles.brand}>
                <Text style={styles.brandMark}>JT</Text>
                <View style={styles.brandText}>
                    <Text style={styles.brandTitle}>JobTracker</Text>
                    <Text style={styles.brandSub}>JobTracker AI</Text>
                </View>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* Nav links */}
            <View style={styles.nav}>
                {!tabs.some((t) => t.key === activeRoute) ? (
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                            if (router.canGoBack()) {
                                router.back();
                            } else {
                                router.replace("/(tabs)" as any);
                            }
                        }}
                        style={({ pressed }) => [
                            styles.navItem,
                            pressed && styles.navItemPressed,
                            { marginBottom: 8, backgroundColor: "rgba(28,27,27,0.04)" }
                        ]}
                    >
                        <MaterialIcons
                            color={colors.onSurfaceVariant}
                            name="arrow-back"
                            size={20}
                        />
                        <Text style={[styles.navLabel, { color: colors.onSurface }]}>Back</Text>
                    </Pressable>
                ) : null}
                {tabs.map((tab) => {
                    const active = activeRoute === tab.key;
                    return (
                        <Pressable
                            accessibilityRole="button"
                            key={tab.key}
                            onPress={() => router.navigate(tab.href as never)}
                            style={({ pressed }) => [
                                styles.navItem,
                                active && styles.navItemActive,
                                pressed && styles.navItemPressed,
                            ]}
                        >
                            <MaterialIcons
                                color={active ? colors.surfaceContainerLowest : colors.onSurfaceVariant}
                                name={tab.icon}
                                size={20}
                            />
                            <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                                {tab.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            {/* Footer spacer */}
            <View style={styles.footer}>
                <Text style={styles.footerText}>v1.0</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    sidebar: {
        backgroundColor: "rgba(255,255,255,0.88)",
        borderColor: "rgba(28,27,27,0.08)",
        borderRadius: radius.xl,
        borderWidth: 1,
        bottom: 16,
        left: 16,
        paddingHorizontal: 12,
        position: "absolute",
        shadowColor: "#1c1b1b",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 24,
        top: 16,
        width: 220,
        zIndex: 50,
    },
    brand: {
        alignItems: "center",
        flexDirection: "row",
        gap: 12,
        marginBottom: 20,
        paddingHorizontal: 4,
    },
    brandMark: {
        backgroundColor: colors.primary,
        borderRadius: radius.md,
        color: colors.surfaceContainerLowest,
        fontFamily: fonts.headline,
        fontSize: 15,
        letterSpacing: 0.5,
        paddingHorizontal: 10,
        paddingVertical: 8,
        textTransform: "uppercase",
    },
    brandText: {
        gap: 1,
    },
    brandTitle: {
        color: colors.onSurface,
        fontFamily: fonts.headline,
        fontSize: 14,
        letterSpacing: 0.3,
        textTransform: "uppercase",
    },
    brandSub: {
        color: colors.onSurfaceVariant,
        fontFamily: fonts.body,
        fontSize: 11,
        letterSpacing: 0.3,
    },
    divider: {
        backgroundColor: "rgba(28,27,27,0.08)",
        height: 1,
        marginBottom: 16,
        marginHorizontal: 4,
    },
    nav: {
        gap: 4,
    },
    navItem: {
        alignItems: "center",
        borderRadius: radius.md,
        flexDirection: "row",
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    navItemActive: {
        backgroundColor: colors.primary,
    },
    navItemPressed: {
        opacity: 0.8,
    },
    navLabel: {
        color: colors.onSurfaceVariant,
        fontFamily: fonts.bodyBold,
        fontSize: 12,
        letterSpacing: 0.8,
        textTransform: "uppercase",
    },
    navLabelActive: {
        color: colors.surfaceContainerLowest,
    },
    footer: {
        marginTop: "auto",
        paddingHorizontal: 4,
        paddingTop: 12,
    },
    footerText: {
        color: colors.outline,
        fontFamily: fonts.body,
        fontSize: 10,
        letterSpacing: 0.5,
        textTransform: "uppercase",
    },
});
