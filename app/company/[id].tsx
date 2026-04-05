import { useAuth } from "@clerk/clerk-expo";
import { useMutation, useQuery } from "convex/react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

import { Card } from "../../components/ui/Card";
import { CenteredPopup } from "../../components/ui/CenteredPopup";
import { GridSurface } from "../../components/ui/GridSurface";
import { Tag } from "../../components/ui/Tag";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  isTrackActionRateLimitError,
  isTrackLimitReachedError,
  MAX_TRACKED_COMPANIES_PER_USER,
} from "../../constants/tracking";
import { colors, fonts, radius } from "../../constants/theme";

function scoreColor(score: number) {
  if (score >= 85) {
    return colors.secondaryContainer;
  }
  if (score >= 70) {
    return colors.primaryContainer;
  }
  return colors.outline;
}



export default function CompanyJobsScreen() {
  const { isSignedIn } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const [isTrackBusy, setIsTrackBusy] = useState(false);
  const [popup, setPopup] = useState<{ title: string; message: string } | null>(null);

  const paramId = params.id;
  const companyIdValue = Array.isArray(paramId) ? paramId[0] : paramId;
  const companyId = companyIdValue as Id<"companies"> | undefined;

  const company = useQuery(api.companies.getById, companyId ? { companyId } : "skip");
  const companyJobs = useQuery(
    api.jobs.listRelevantByCompanyForMe,
    companyId ? { companyId } : "skip",
  );
  const isTracked = useQuery(api.trackedCompanies.isTracked, companyId ? { companyId } : "skip");
  const trackedCompanies = useQuery(api.trackedCompanies.listTrackedByMe, {});

  const track = useMutation(api.trackedCompanies.track);
  const untrack = useMutation(api.trackedCompanies.untrack);

  const trackingStateKnown = typeof isTracked === "boolean";
  const tracking = isTracked === true;
  const openPopup = (title: string, message: string) => {
    setPopup({ title, message });
  };

  const toggleTrack = async () => {
    if (!companyId || isTrackBusy || !trackingStateKnown) {
      return;
    }
    if (!isSignedIn) {
      router.push("/(auth)/sign-in");
      return;
    }
    try {
      setIsTrackBusy(true);
      if (tracking) {
        await untrack({ companyId });
      } else {
        const trackedCount = trackedCompanies?.length ?? 0;
        if (trackedCount >= MAX_TRACKED_COMPANIES_PER_USER) {
          openPopup(
            "Tracking limit reached",
            `You can only track up to ${MAX_TRACKED_COMPANIES_PER_USER} companies. Untrack one to add a new company.`,
          );
          return;
        }
        await track({ companyId });
      }
    } catch (error) {
      if (isTrackLimitReachedError(error)) {
        openPopup(
          "Tracking limit reached",
          `You can only track up to ${MAX_TRACKED_COMPANIES_PER_USER} companies. Untrack one to add a new company.`,
        );
      } else if (isTrackActionRateLimitError(error)) {
        openPopup(
          "Please wait a moment",
          "You are updating tracked companies too quickly. Try again in a few seconds.",
        );
      } else {
        openPopup(
          "Could not update tracking",
          "Something went wrong while updating tracked companies. Please try again.",
        );
        console.warn("Failed to toggle tracked company", error);
      }
    } finally {
      setIsTrackBusy(false);
    }
  };

  const isLoading = companyId && (company === undefined || companyJobs === undefined);

  const formatFollowers = (count: number) => {
    if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
    return `${count}`;
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerShown: !isDesktop,
          title: company?.name ?? "Company Jobs",
          headerStyle: { backgroundColor: colors.surfaceContainerLowest },
          headerTintColor: colors.onSurface,
          headerTitleStyle: {
            fontFamily: fonts.bodySemiBold,
            fontSize: 16,
          },
        }}
      />
      <GridSurface>
        <ScrollView
          contentContainerStyle={[styles.content, {
            paddingTop: isDesktop ? 32 : 14,
            paddingBottom: Math.max(insets.bottom, 16) + 10,
            paddingLeft: isDesktop ? 252 : 20
          }]}
          showsVerticalScrollIndicator={false}
        >
          {isLoading ? (
            <Card style={styles.emptyCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.emptyTitle}>Loading jobs...</Text>
            </Card>
          ) : !companyId ? (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Invalid company</Text>
              <Text style={styles.emptyBody}>Please go back and open a valid company card.</Text>
            </Card>
          ) : !company ? (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Company not found</Text>
              <Text style={styles.emptyBody}>This company may no longer be available.</Text>
            </Card>
          ) : (
            <>
              {/* Company Summary Card */}
              <View style={styles.summaryCard}>
                <View style={styles.summaryTopRow}>
                  <View style={styles.summaryIdentity}>
                    {company.logoUrl ? (
                      <Image source={{ uri: company.logoUrl }} style={styles.summaryLogo} />
                    ) : (
                      <View style={[styles.summaryLogo, styles.summaryLogoFallback]}>
                        <Text style={styles.summaryLogoLetter}>
                          {company.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.summaryNameWrap}>
                      <Text numberOfLines={1} style={styles.summaryName}>
                        {company.name}
                      </Text>
                      <Text style={styles.summaryFollowers}>
                        {formatFollowers(company.followerCount)} followers
                        {company.location ? ` · ${company.location}` : ""}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    disabled={!trackingStateKnown || isTrackBusy}
                    onPress={() => void toggleTrack()}
                    style={({ pressed }) => [
                      styles.summaryTrackBtn,
                      tracking && styles.summaryTrackingBtn,
                      pressed && styles.trackButtonPressed,
                      (!trackingStateKnown || isTrackBusy) && styles.trackButtonDisabled,
                    ]}
                  >
                    <Text style={[styles.summaryTrackLabel, tracking && styles.summaryTrackingLabel]}>
                      {tracking ? "Tracking" : isTrackBusy ? "Tracking..." : "Track"}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.summaryTagsRow}>
                  {company.industry ? <Tag label={company.industry} /> : null}
                  <Tag label={`${company.openRoleCount} open roles`} />
                </View>

                <Text numberOfLines={4} style={styles.summaryDescription}>
                  {company.description}
                </Text>
              </View>

              {/* Jobs Section */}
              <Text style={styles.jobsSectionTitle}>
                Available Relevant Positions ({companyJobs?.length ?? 0})
              </Text>

              {(companyJobs?.length ?? 0) === 0 ? (
                <Card style={styles.emptyCard}>
                  {!isSignedIn ? (
                    <>
                      <Text style={styles.emptyTitle}>Log in to view relevant jobs</Text>
                      <Text style={styles.emptyBody}>
                        Sign in to personalize your profile and see relevance-ranked positions for
                        this company.
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push("/(auth)/sign-in")}
                        style={({ pressed }) => [
                          styles.emptyAction,
                          pressed && styles.trackButtonPressed,
                        ]}
                      >
                        <Text style={styles.emptyActionLabel}>Sign in</Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Text style={styles.emptyTitle}>No one is tracking this company yet</Text>
                      <Text style={styles.emptyBody}>
                        No data available. Press the track button to view all the relevant job
                        positions and be notified if new openings are found
                      </Text>
                    </>
                  )}
                </Card>
              ) : (
                <View style={styles.listContent}>
                  {companyJobs!.map((item) => {
                    const ringSize = 52;
                    const strokeWidth = 6;
                    const radiusValue = (ringSize - strokeWidth) / 2;
                    const circumference = 2 * Math.PI * radiusValue;
                    const clampedScore = Math.min(
                      100,
                      Math.max(0, item.relevanceScore ?? 0),
                    );
                    const progress = (clampedScore / 100) * circumference;

                    return (
                    <Pressable
                      key={item._id}
                      accessibilityRole="button"
                      onPress={() => router.push(`/job/${item._id}`)}
                      style={({ pressed }) => [styles.jobCard, pressed && styles.jobCardPressed]}
                    >
                      <View style={styles.jobContent}>
                        <View style={styles.jobTopRow}>
                          <Text numberOfLines={2} style={styles.jobTitle}>
                            {item.title}
                          </Text>
                        </View>
                        <Text style={styles.jobMeta}>
                          {item.location} {"\u2022"} {item.employmentType}
                        </Text>
                        {item.salaryRange ? (
                          <Text numberOfLines={1} style={styles.jobSalary}>
                            {item.salaryRange}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.scoreWrap}>
                        <Svg height={ringSize} width={ringSize}>
                          <Circle
                            cx={ringSize / 2}
                            cy={ringSize / 2}
                            fill="none"
                            r={radiusValue}
                            stroke="rgba(28,27,27,0.12)"
                            strokeWidth={strokeWidth}
                          />
                          <Circle
                            cx={ringSize / 2}
                            cy={ringSize / 2}
                            fill="none"
                            r={radiusValue}
                            stroke={scoreColor(clampedScore)}
                            strokeDasharray={`${progress}, ${circumference}`}
                            strokeLinecap="round"
                            strokeWidth={strokeWidth}
                            transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                          />
                        </Svg>
                        <View style={styles.scoreLabelWrap}>
                          <Text style={styles.scoreValue}>{clampedScore}%</Text>
                        </View>
                      </View>
                    </Pressable>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </GridSurface>
      <CenteredPopup
        message={popup?.message ?? ""}
        onClose={() => setPopup(null)}
        title={popup?.title ?? ""}
        visible={popup !== null}
      />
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
    gap: 16,
    paddingHorizontal: 20,
  },
  summaryCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  summaryTopRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryIdentity: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 10,
    marginRight: 12,
  },
  summaryLogo: {
    borderRadius: radius.md,
    height: 48,
    width: 48,
  },
  summaryLogoFallback: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainer,
    borderColor: "rgba(28,27,27,0.1)",
    borderWidth: 1,
    justifyContent: "center",
  },
  summaryLogoLetter: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 18,
  },
  summaryNameWrap: {
    flex: 1,
  },
  summaryName: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 18,
    lineHeight: 22,
  },
  summaryFollowers: {
    color: colors.outline,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    marginTop: 2,
  },
  summaryTrackBtn: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.14)",
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  summaryTrackingBtn: {
    backgroundColor: "rgba(210,64,49,0.12)",
    borderColor: "rgba(210,64,49,0.3)",
  },
  summaryTrackLabel: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  summaryTrackingLabel: {
    color: colors.primary,
  },
  summaryTagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  summaryDescription: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
  },
  jobsSectionTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 20,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  listContent: {
    gap: 10,
    paddingBottom: 20,
  },
  jobCard: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 14,
  },
  jobContent: {
    flex: 1,
    gap: 8,
    marginRight: 12,
  },
  jobCardPressed: {
    opacity: 0.9,
  },
  jobTopRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
  },
  jobTitle: {
    color: colors.onSurface,
    flex: 1,
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 21,
  },
  jobMeta: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    textTransform: "uppercase",
  },
  jobSalary: {
    color: colors.secondary,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  scoreWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  scoreLabelWrap: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  scoreValue: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.3,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 10,
    padding: 18,
  },
  emptyTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    textAlign: "center",
  },
  emptyBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  emptyAction: {
    alignItems: "center",
    borderColor: "rgba(28,27,27,0.14)",
    borderRadius: radius.full,
    borderWidth: 1,
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  emptyActionLabel: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  trackButtonPressed: {
    opacity: 0.9,
  },
  trackButtonDisabled: {
    opacity: 0.55,
  },
});

