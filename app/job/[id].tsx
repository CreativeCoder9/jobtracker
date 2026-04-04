import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MatchReasonCard } from "../../components/MatchReasonCard";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { GridSurface } from "../../components/ui/GridSurface";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { colors, fonts, radius } from "../../constants/theme";

function ringColor(score: number) {
  if (score >= 85) {
    return colors.secondaryContainer;
  }
  if (score >= 70) {
    return colors.primaryContainer;
  }
  return colors.outline;
}

export default function JobDetailScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const [isBookmarkBusy, setIsBookmarkBusy] = useState(false);

  const paramId = params.id;
  const jobIdValue = Array.isArray(paramId) ? paramId[0] : paramId;
  const jobId = jobIdValue as Id<"jobs"> | undefined;

  const jobWithCompany = useQuery(api.jobs.getById, jobId ? { jobId } : "skip");
  const alert = useQuery(api.jobAlerts.getMyAlertForJob, jobId ? { jobId } : "skip");
  const isSaved = useQuery(api.savedJobs.isSaved, jobId ? { jobId } : "skip");

  const saveJob = useMutation(api.savedJobs.save);
  const unsaveJob = useMutation(api.savedJobs.unsave);
  const markRead = useMutation(api.jobAlerts.markRead);

  useEffect(() => {
    if (!alert || alert.isRead) {
      return;
    }
    void markRead({ alertId: alert._id });
  }, [alert, markRead]);

  const onToggleSaved = async () => {
    if (!jobId || typeof isSaved !== "boolean" || isBookmarkBusy) {
      return;
    }

    try {
      setIsBookmarkBusy(true);
      if (isSaved) {
        await unsaveJob({ jobId });
      } else {
        await saveJob({ jobId });
      }
    } finally {
      setIsBookmarkBusy(false);
    }
  };

  const onApply = async () => {
    if (!jobWithCompany?.applicationUrl) {
      return;
    }
    try {
      const supported = await Linking.canOpenURL(jobWithCompany.applicationUrl);
      if (!supported) {
        console.warn("Cannot open application URL:", jobWithCompany.applicationUrl);
        return;
      }
      await Linking.openURL(jobWithCompany.applicationUrl);
    } catch (error) {
      console.error("Failed to open application URL", error);
    }
  };

  const ringSize = 74;
  const strokeWidth = 7;
  const radiusValue = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radiusValue;
  const score = alert ? Math.min(100, Math.max(0, alert.relevanceScore)) : null;
  const progress = score === null ? 0 : (score / 100) * circumference;

  const bookmarkIcon =
    typeof isSaved === "boolean" && isSaved ? "bookmark" : "bookmark-outline";
  const bookmarkColor =
    typeof isSaved === "boolean" && isSaved ? colors.primary : colors.onSurface;

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: "Job Detail",
          headerStyle: { backgroundColor: colors.surfaceContainerLowest },
          headerTintColor: colors.onSurface,
          headerTitleStyle: {
            fontFamily: fonts.bodySemiBold,
            fontSize: 16,
          },
          headerRight: () => (
            <Pressable
              accessibilityLabel={
                typeof isSaved === "boolean" && isSaved ? "Remove bookmark" : "Save job"
              }
              accessibilityRole="button"
              disabled={typeof isSaved !== "boolean" || isBookmarkBusy}
              onPress={onToggleSaved}
              style={({ pressed }) => [
                styles.bookmarkButton,
                (pressed || isBookmarkBusy) && styles.bookmarkButtonPressed,
              ]}
            >
              <Ionicons color={bookmarkColor} name={bookmarkIcon} size={21} />
            </Pressable>
          ),
        }}
      />

      <GridSurface>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 16) + 94 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {!jobId ? (
            <Card style={styles.infoCard}>
              <Text style={styles.infoTitle}>Invalid job id</Text>
              <Text style={styles.infoBody}>Unable to load this job posting.</Text>
            </Card>
          ) : jobWithCompany === undefined ? (
            <Card style={styles.infoCard}>
              <Text style={styles.infoTitle}>Loading job...</Text>
            </Card>
          ) : jobWithCompany === null ? (
            <Card style={styles.infoCard}>
              <Text style={styles.infoTitle}>Job not found</Text>
              <Text style={styles.infoBody}>This role may no longer be available.</Text>
            </Card>
          ) : (
            <>
              <Card style={styles.heroCard}>
                <View style={styles.heroTop}>
                  <View style={styles.identityWrap}>
                    {jobWithCompany.company?.logoUrl ? (
                      <Image
                        source={{ uri: jobWithCompany.company.logoUrl }}
                        style={styles.logo}
                      />
                    ) : (
                      <View style={[styles.logo, styles.logoFallback]}>
                        <Text style={styles.logoLetter}>
                          {jobWithCompany.company?.name?.charAt(0).toUpperCase() ?? "C"}
                        </Text>
                      </View>
                    )}
                    <View style={styles.identityText}>
                      <Text numberOfLines={1} style={styles.companyName}>
                        {jobWithCompany.company?.name ?? "Company"}
                      </Text>
                      <Text style={styles.jobTitle}>{jobWithCompany.title}</Text>
                    </View>
                  </View>

                  <View style={styles.ringWrap}>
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
                        stroke={ringColor(score ?? 0)}
                        strokeDasharray={`${progress}, ${circumference}`}
                        strokeLinecap="round"
                        strokeWidth={strokeWidth}
                        transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                      />
                    </Svg>
                    <View style={styles.ringLabelWrap}>
                      <Text style={styles.ringLabel}>{score === null ? "-" : `${score}%`}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>{jobWithCompany.location}</Text>
                  <Text style={styles.metaDivider}>•</Text>
                  <Text style={styles.metaText}>{jobWithCompany.employmentType}</Text>
                  {jobWithCompany.salaryRange ? (
                    <>
                      <Text style={styles.metaDivider}>•</Text>
                      <Text style={styles.metaText}>{jobWithCompany.salaryRange}</Text>
                    </>
                  ) : null}
                </View>
              </Card>

              {alert ? <MatchReasonCard reasons={alert.matchReasons} /> : null}

              <View style={styles.bentoGrid}>
                <Card style={styles.bentoCard}>
                  <Text style={styles.bentoTitle}>Role Overview</Text>
                  <Text style={styles.bentoBody}>{jobWithCompany.description}</Text>
                </Card>
                <Card style={styles.bentoCard}>
                  <Text style={styles.bentoTitle}>Requirements</Text>
                  <Text style={styles.bentoBody}>{jobWithCompany.requirements}</Text>
                </Card>
              </View>
            </>
          )}
        </ScrollView>
      </GridSurface>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Button
          disabled={!jobWithCompany?.applicationUrl}
          label="Apply Now"
          onPress={() => void onApply()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  content: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  infoCard: {
    gap: 8,
    padding: 16,
  },
  infoTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
  },
  infoBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
  },
  heroCard: {
    gap: 14,
    padding: 16,
  },
  heroTop: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  identityWrap: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 10,
  },
  logo: {
    borderRadius: radius.md,
    height: 52,
    width: 52,
  },
  logoFallback: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainer,
    borderColor: "rgba(28,27,27,0.1)",
    borderWidth: 1,
    justifyContent: "center",
  },
  logoLetter: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 16,
  },
  identityText: {
    flex: 1,
    gap: 3,
  },
  companyName: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  jobTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 24,
    lineHeight: 27,
    textTransform: "uppercase",
  },
  ringWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  ringLabelWrap: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  ringLabel: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    letterSpacing: 0.5,
  },
  metaRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  metaText: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    textTransform: "uppercase",
  },
  metaDivider: {
    color: colors.outline,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  bentoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  bentoCard: {
    flexBasis: "48%",
    flexGrow: 1,
    gap: 8,
    minWidth: 150,
    padding: 16,
  },
  bentoTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  bentoBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  bottomBar: {
    backgroundColor: "rgba(252,249,248,0.98)",
    borderTopColor: "rgba(28,27,27,0.12)",
    borderTopWidth: 1,
    bottom: 0,
    left: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    position: "absolute",
    right: 0,
  },
  bookmarkButton: {
    alignItems: "center",
    borderRadius: radius.full,
    height: 34,
    justifyContent: "center",
    width: 34,
  },
  bookmarkButtonPressed: {
    opacity: 0.65,
  },
});
