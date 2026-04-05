import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { InsightsBento } from "../../components/InsightsBento";
import { JobAlertCard } from "../../components/JobAlertCard";
import { TrackedCompanyChip } from "../../components/TrackedCompanyChip";
import { GlassHeader } from "../../components/ui/GlassHeader";
import { GridSurface } from "../../components/ui/GridSurface";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { colors, fonts } from "../../constants/theme";
import { useCurrentUser } from "../../hooks/useCurrentUser";

function SectionTitle({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

const DESKTOP_BREAKPOINT = 768;

export default function DashboardScreen() {
  const { user } = useCurrentUser();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP_BREAKPOINT;

  const unreadAlerts = useQuery(api.jobAlerts.listMyUnreadAlerts) ?? [];
  const allAlerts = useQuery(api.jobAlerts.listMyAlerts) ?? [];
  const trackedCompanies = useQuery(api.trackedCompanies.listTrackedByMe) ?? [];
  const alertCounts = useQuery(api.jobAlerts.getAlertCounts) ?? { total: 0, unread: 0 };

  const marketEdgePercent = useMemo(() => {
    if (trackedCompanies.length === 0) {
      return 0;
    }

    const activeCompanyIds = new Set(allAlerts.map((alert) => String(alert.companyId)));
    const companiesWithAlerts = trackedCompanies.filter((company) =>
      activeCompanyIds.has(String(company._id)),
    ).length;

    return Math.round((companiesWithAlerts / trackedCompanies.length) * 100);
  }, [allAlerts, trackedCompanies]);

  const welcomeName =
    user?.firstName?.trim() || user?.name?.trim() || user?.email?.trim() || "there";
  const targetRoleLabel = user?.targetJobTitle?.trim() ?? "";

  const onAlertPress = (_alertId: Id<"jobAlerts">, jobId: Id<"jobs">) => {
    router.push(`/job/${jobId}`);
  };

  return (
    <View style={styles.screen}>
      <GlassHeader title="Dream Board" />
      <GridSurface>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: isDesktop ? 32 : insets.top + 88,
              paddingLeft: isDesktop ? 252 : 20,
              paddingBottom: 24,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <Text style={styles.kicker}>Dashboard Status</Text>
            <Text style={styles.heroTitle}>Welcome back, {welcomeName}.</Text>
            <Text style={styles.heroBody}>
              Your dream-board refreshes automatically when relevant roles are added.
            </Text>
            <View style={styles.targetRoleRow}>
              <Text style={styles.targetRoleCaption}>Target Role</Text>
              {targetRoleLabel ? (
                <View style={styles.targetRoleBadge}>
                  <Text style={styles.targetRoleBadgeLabel}>{targetRoleLabel}</Text>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.navigate("/(tabs)/profile")}
                  style={({ pressed }) => [
                    styles.targetRoleMissingLink,
                    pressed && styles.discoverLinkPressed,
                  ]}
                >
                  <Text style={styles.targetRoleMissingLinkLabel}>Set target role</Text>
                </Pressable>
              )}
            </View>
          </View>

          <View style={styles.section}>
            <SectionTitle title="Highly Relevant Alerts" />
            {unreadAlerts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No unread alerts right now</Text>
                <Text style={styles.emptyBody}>
                  Track more companies in Discover to grow your alert feed.
                </Text>
              </View>
            ) : (
              <View style={[styles.alertList, isDesktop && styles.alertListDesktop]}>
                {unreadAlerts.map((alert) => (
                  <View key={alert._id} style={isDesktop ? styles.alertItemDesktop : undefined}>
                    <JobAlertCard alert={alert} onPress={onAlertPress} />
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.section}>
            <SectionTitle title="Tracked Companies" />
            {trackedCompanies.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No tracked companies yet</Text>
                <Text style={styles.emptyBody}>
                  Start following companies from Discover to build your board.
                </Text>
              </View>
            ) : (
              <FlatList
                contentContainerStyle={styles.trackedList}
                data={trackedCompanies}
                horizontal
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <TrackedCompanyChip
                    company={item}
                    onPress={(companyId) =>
                      router.navigate(`/(tabs)/discover?companyId=${companyId}` as never)
                    }
                  />
                )}
                showsHorizontalScrollIndicator={false}
              />
            )}
          </View>

          <View style={styles.section}>
            <SectionTitle title="Insights" />
            <InsightsBento
              activeLeads={alertCounts.unread}
              marketEdgePercent={marketEdgePercent}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate("/(tabs)/discover")}
            style={({ pressed }) => [styles.discoverLink, pressed && styles.discoverLinkPressed]}
          >
            <Text style={styles.discoverLinkLabel}>Discover More Companies</Text>
          </Pressable>
        </ScrollView>
      </GridSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  content: {
    alignSelf: "center",
    maxWidth: 1024,
    width: "100%",
    gap: 24,
    paddingHorizontal: 20,
  },
  hero: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  kicker: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 1,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  heroTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 28,
    letterSpacing: 0.4,
    lineHeight: 32,
    textTransform: "uppercase",
  },
  heroBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
  },
  targetRoleRow: {
    gap: 8,
    marginTop: 14,
  },
  targetRoleCaption: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  targetRoleBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  targetRoleBadgeLabel: {
    color: colors.surfaceContainerLowest,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  targetRoleMissingLink: {
    alignSelf: "flex-start",
    borderColor: "rgba(28,27,27,0.14)",
    borderRadius: 9999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  targetRoleMissingLinkLabel: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 20,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  alertList: {
    gap: 10,
  },
  alertListDesktop: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  alertItemDesktop: {
    width: "49%",
  },
  trackedList: {
    gap: 10,
    paddingRight: 8,
  },
  emptyCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  emptyTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
  emptyBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  discoverLink: {
    alignSelf: "center",
    alignItems: "center",
    borderColor: "rgba(28,27,27,0.14)",
    borderRadius: 9999,
    borderWidth: 1,
    marginTop: 2,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  discoverLinkPressed: {
    opacity: 0.85,
  },
  discoverLinkLabel: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
});
