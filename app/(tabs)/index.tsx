import { useQuery } from "convex/react";
import { useAuth } from "@clerk/clerk-expo";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useWindowDimensions } from "react-native";
import {
  FlatList,
  Platform,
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
const MIN_TRACKED_COMPANIES_FOR_DASHBOARD = 1;
const DASHBOARD_ONBOARDING_SKIP_SESSION_KEY_PREFIX = "dashboardOnboardingSkip";

const GUEST_GET_STARTED_STEPS = [
  {
    title: "Set your dream role profile",
    body: "Sign in and tell the AI agent your role, skills, level, and location preferences.",
  },
  {
    title: "Activate company tracking",
    body: "Track companies you care about so JobTracker AI can monitor their job pages for you.",
  },
  {
    title: "Review AI-ranked matches",
    body: "Get dream-job alerts with relevance scores and clear match reasons.",
  },
] as const;

export default function DashboardScreen() {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const { user, isLoading } = useCurrentUser();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP_BREAKPOINT;
  const [hasSkippedOnboardingForSession, setHasSkippedOnboardingForSession] = useState(false);

  const onboardingSkipSessionKey = useMemo(() => {
    if (!sessionId) {
      return null;
    }
    return `${DASHBOARD_ONBOARDING_SKIP_SESSION_KEY_PREFIX}:${sessionId}`;
  }, [sessionId]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") {
      setHasSkippedOnboardingForSession(false);
      return;
    }

    if (!onboardingSkipSessionKey) {
      setHasSkippedOnboardingForSession(false);
      return;
    }

    try {
      setHasSkippedOnboardingForSession(
        window.sessionStorage.getItem(onboardingSkipSessionKey) === "1",
      );
    } catch {
      setHasSkippedOnboardingForSession(false);
    }
  }, [onboardingSkipSessionKey]);

  const unreadAlertsQuery = useQuery(
    api.jobAlerts.listMyUnreadAlerts,
    isSignedIn ? {} : "skip",
  );
  const unreadAlerts = useMemo(() => unreadAlertsQuery ?? [], [unreadAlertsQuery]);
  const allAlertsQuery = useQuery(api.jobAlerts.listMyAlerts, isSignedIn ? {} : "skip");
  const allAlerts = useMemo(() => allAlertsQuery ?? [], [allAlertsQuery]);
  const trackedCompaniesQuery = useQuery(
    api.trackedCompanies.listTrackedByMe,
    isSignedIn ? {} : "skip",
  );
  const trackedCompanies = useMemo(() => trackedCompaniesQuery ?? [], [trackedCompaniesQuery]);
  const alertCountsQuery = useQuery(api.jobAlerts.getAlertCounts, isSignedIn ? {} : "skip");
  const alertCounts = useMemo(
    () => alertCountsQuery ?? { total: 0, unread: 0 },
    [alertCountsQuery],
  );

  const hasUpdatedProfile = Boolean(
    user?.targetRoleKey?.trim() ||
    user?.targetJobTitle?.trim() ||
    user?.positionLevel ||
    (user?.skills?.length ?? 0) > 0 ||
    user?.degree?.trim() ||
    user?.locationCity?.trim() ||
    user?.locationCountry?.trim(),
  );

  const hasMetAllOnboardingConditions =
    !isLoading &&
    trackedCompaniesQuery !== undefined &&
    hasUpdatedProfile &&
    trackedCompanies.length >= MIN_TRACKED_COMPANIES_FOR_DASHBOARD;

  const isOnboardingDecisionReady = !isLoading && trackedCompaniesQuery !== undefined;

  const shouldShowOnboardingWidget =
    isOnboardingDecisionReady &&
    !hasSkippedOnboardingForSession &&
    !hasMetAllOnboardingConditions;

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

  if (!isLoaded) {
    return null;
  }

  if (!isSignedIn) {
    return (
      <View style={styles.screen}>
        <GlassHeader title="JobTracker AI" />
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
            <View style={styles.onboardingCard}>
              <Text style={styles.kicker}>Welcome</Text>
              <Text style={styles.heroTitle}>Hunt for dream jobs with AI</Text>
              <Text style={styles.heroBody}>
                JobTracker AI continuously watches the companies you care about, filters openings
                against your profile, and surfaces the highest-fit roles first.
              </Text>
              <View style={styles.guestCtaRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.navigate("/(auth)/sign-in")}
                  style={({ pressed }) => [
                    styles.guestPrimaryAction,
                    pressed && styles.discoverLinkPressed,
                  ]}
                >
                  <Text style={styles.guestPrimaryActionLabel}>Launch my AI tracker</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.navigate("/(tabs)/discover")}
                  style={({ pressed }) => [
                    styles.onboardingAction,
                    pressed && styles.discoverLinkPressed,
                  ]}
                >
                  <Text style={styles.onboardingActionLabel}>Explore companies</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.section}>
              <SectionTitle title="How The AI Agent Helps" />
              <View style={styles.guestFeatureList}>
                <View style={styles.guestFeatureCard}>
                  <Text style={styles.guestFeatureTitle}>Always-on monitoring</Text>
                  <Text style={styles.guestFeatureBody}>
                    It keeps checking tracked company career pages so you don't miss new roles.
                  </Text>
                </View>
                <View style={styles.guestFeatureCard}>
                  <Text style={styles.guestFeatureTitle}>Dream-job prioritization</Text>
                  <Text style={styles.guestFeatureBody}>
                    It ranks openings against your profile and pushes high-fit opportunities first.
                  </Text>
                </View>
                <View style={styles.guestFeatureCard}>
                  <Text style={styles.guestFeatureTitle}>Action-ready alerts</Text>
                  <Text style={styles.guestFeatureBody}>
                    You get matched alerts, save-worthy roles, and optional notifications in one flow.
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <SectionTitle title="Get Started" />
              <View style={styles.guestSetupCard}>
                <View style={styles.guestSetupList}>
                  {GUEST_GET_STARTED_STEPS.map((step, index) => (
                    <View
                      key={step.title}
                      style={[
                        styles.guestSetupStep,
                        index === GUEST_GET_STARTED_STEPS.length - 1 && styles.guestSetupStepLast,
                      ]}
                    >
                      <View style={styles.guestSetupIndex}>
                        <Text style={styles.guestSetupIndexLabel}>{index + 1}</Text>
                      </View>
                      <View style={styles.guestSetupCopy}>
                        <Text style={styles.guestSetupTitle}>{step.title}</Text>
                        <Text style={styles.guestSetupBody}>{step.body}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </ScrollView>
        </GridSurface>
      </View>
    );
  }

  const onAlertPress = (_alertId: Id<"jobAlerts">, jobId: Id<"jobs">) => {
    router.push(`/job/${jobId}`);
  };

  return (
    <View style={styles.screen}>
      <GlassHeader title="JobTracker AI" />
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
          {!isOnboardingDecisionReady ? (
            <View style={styles.loadingCard}>
              <Text style={styles.kicker}>Loading</Text>
              <Text style={styles.heroTitle}>Preparing your dashboard...</Text>
              <Text style={styles.heroBody}>
                We are checking your profile and tracked companies.
              </Text>
            </View>
          ) : shouldShowOnboardingWidget ? (
            <View style={styles.onboardingCard}>
              <Text style={styles.kicker}>Welcome Setup</Text>
              <Text style={styles.heroTitle}>Complete onboarding to unlock your dashboard.</Text>
              <Text style={styles.heroBody}>
                Finish your profile and track at least {MIN_TRACKED_COMPANIES_FOR_DASHBOARD} companies
                to start seeing alerts, insights, and your full JobTracker AI.
              </Text>

              <View style={styles.onboardingChecklist}>
                <View style={styles.onboardingStep}>
                  <Text style={styles.onboardingStepTitle}>1. Update your profile</Text>
                  <Text style={styles.onboardingStepBody}>
                    Set your target role, skills, and preferences from Profile.
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.navigate("/(tabs)/profile")}
                    style={({ pressed }) => [
                      styles.onboardingAction,
                      pressed && styles.discoverLinkPressed,
                    ]}
                  >
                    <Text style={styles.onboardingActionLabel}>Go to Profile</Text>
                  </Pressable>
                </View>

                <View style={styles.onboardingStep}>
                  <Text style={styles.onboardingStepTitle}>2. Track at least 1 company</Text>
                  <Text style={styles.onboardingStepBody}>
                    Progress: {trackedCompanies.length}/{MIN_TRACKED_COMPANIES_FOR_DASHBOARD}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.navigate("/(tabs)/discover")}
                    style={({ pressed }) => [
                      styles.onboardingAction,
                      pressed && styles.discoverLinkPressed,
                    ]}
                  >
                    <Text style={styles.onboardingActionLabel}>Discover Companies</Text>
                  </Pressable>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setHasSkippedOnboardingForSession(true);
                  if (
                    Platform.OS === "web" &&
                    typeof window !== "undefined" &&
                    onboardingSkipSessionKey
                  ) {
                    try {
                      window.sessionStorage.setItem(onboardingSkipSessionKey, "1");
                    } catch {
                      // noop
                    }
                  }
                }}
                style={({ pressed }) => [
                  styles.onboardingSkipAction,
                  pressed && styles.discoverLinkPressed,
                ]}
              >
                <Text style={styles.onboardingSkipActionLabel}>Skip onboarding</Text>
              </Pressable>
            </View>
          ) : (
            <>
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
            </>
          )}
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
  onboardingCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
    padding: 18,
  },
  loadingCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
    padding: 18,
  },
  onboardingChecklist: {
    gap: 12,
    marginTop: 4,
  },
  onboardingStep: {
    backgroundColor: colors.surface,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  onboardingStepTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  onboardingStepBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  onboardingAction: {
    alignSelf: "flex-start",
    borderColor: "rgba(28,27,27,0.14)",
    borderRadius: 9999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  onboardingActionLabel: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  onboardingSkipAction: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  onboardingSkipActionLabel: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  guestCtaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 2,
  },
  guestPrimaryAction: {
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderRadius: 9999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  guestPrimaryActionLabel: {
    color: colors.surfaceContainerLowest,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  guestFeatureList: {
    gap: 10,
  },
  guestFeatureCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
    padding: 14,
  },
  guestFeatureTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  guestFeatureBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  guestSetupCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  guestSetupList: {
    gap: 12,
  },
  guestSetupStep: {
    alignItems: "flex-start",
    borderBottomColor: "rgba(28,27,27,0.08)",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    paddingBottom: 12,
  },
  guestSetupStepLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  guestSetupIndex: {
    alignItems: "center",
    backgroundColor: "rgba(210,64,49,0.12)",
    borderColor: "rgba(210,64,49,0.25)",
    borderRadius: 9999,
    borderWidth: 1,
    height: 26,
    justifyContent: "center",
    marginTop: 1,
    width: 26,
  },
  guestSetupIndexLabel: {
    color: colors.primary,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.2,
  },
  guestSetupCopy: {
    flex: 1,
    gap: 4,
  },
  guestSetupTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
  },
  guestSetupBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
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
