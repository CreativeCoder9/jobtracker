import { useAuth } from "@clerk/clerk-expo";
import { useMutation, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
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

function splitParagraphs(content: string): string[] {
  return content
    .split(/\r?\n\s*\r?\n/g)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

function normalizeParagraph(paragraph: string): string {
  return paragraph
    .replace(/^[\s\-*\u2022\u25cf\u25e6\u25aa]+/, "")
    .replace(/^\s*\d+[\).:-]\s*/, "")
    .replace(/\b([A-Za-z])\.\s+([A-Za-z])\./g, "$1.$2.")
    .replace(/\s+/g, " ")
    .trim();
}
function splitByFullStop(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] !== ".") {
      continue;
    }
    let nextIndex = index + 1;
    while (nextIndex < text.length && /\s/.test(text[nextIndex]!)) {
      nextIndex += 1;
    }
    const nextChar = text[nextIndex];
    const isBoundary = !nextChar || /[A-Z0-9("']/.test(nextChar);
    if (!isBoundary) {
      continue;
    }
    const segment = text.slice(start, index + 1).trim();
    if (segment) {
      parts.push(segment);
    }
    start = index + 1;
  }
  const tail = text.slice(start).trim();
  if (tail) {
    parts.push(tail);
  }
  return parts.length > 0 ? parts : [text.trim()].filter(Boolean);
}
function segmentParagraphs(content: string): string[] {
  const rawParagraphs = splitParagraphs(content).map(normalizeParagraph).filter(Boolean);
  if (rawParagraphs.length === 0) {
    return [];
  }
  const segmented: string[] = [];
  for (const paragraph of rawParagraphs) {
    segmented.push(...splitByFullStop(paragraph));
  }
  return segmented;
}
export default function JobDetailScreen() {
  const { isSignedIn } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const [isBookmarkBusy, setIsBookmarkBusy] = useState(false);
  const [isMarkReadBusy, setIsMarkReadBusy] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<"saved" | "removed" | null>(null);
  const [readFeedback, setReadFeedback] = useState(false);

  const paramId = params.id;
  const jobIdValue = Array.isArray(paramId) ? paramId[0] : paramId;
  const jobId = jobIdValue as Id<"jobs"> | undefined;

  const jobWithCompany = useQuery(api.jobs.getById, jobId ? { jobId } : "skip");
  const alert = useQuery(api.jobAlerts.getMyAlertForJob, jobId ? { jobId } : "skip");
  const isSaved = useQuery(api.savedJobs.isSaved, jobId ? { jobId } : "skip");

  const saveJob = useMutation(api.savedJobs.save);
  const unsaveJob = useMutation(api.savedJobs.unsave);
  const markRead = useMutation(api.jobAlerts.markRead);

  const onToggleSaved = async () => {
    if (!jobId || typeof isSaved !== "boolean" || isBookmarkBusy) {
      return;
    }
    if (!isSignedIn) {
      router.push("/(auth)/sign-in");
      return;
    }

    try {
      setIsBookmarkBusy(true);
      if (isSaved) {
        await unsaveJob({ jobId });
        setSaveFeedback("removed");
      } else {
        await saveJob({ jobId });
        setSaveFeedback("saved");
      }
      setTimeout(() => setSaveFeedback(null), 1600);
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

  const onMarkRead = async () => {
    if (!alert || alert.isRead || isMarkReadBusy) {
      return;
    }
    if (!isSignedIn) {
      router.push("/(auth)/sign-in");
      return;
    }

    try {
      setIsMarkReadBusy(true);
      await markRead({ alertId: alert._id });
      setReadFeedback(true);
      setTimeout(() => setReadFeedback(false), 1600);
    } finally {
      setIsMarkReadBusy(false);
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
  const canMarkRead = Boolean(alert && !alert.isRead && !isMarkReadBusy);
  const showReadDone = Boolean(alert?.isRead) || readFeedback;
  const saveStateLabel =
    saveFeedback === "saved"
      ? "Saved"
      : saveFeedback === "removed"
        ? "Removed"
        : typeof isSaved === "boolean" && isSaved
          ? "Saved"
          : null;

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerShown: !isDesktop,
          title: "Job Detail",
          headerStyle: { backgroundColor: colors.surfaceContainerLowest },
          headerTintColor: colors.onSurface,
          headerTitleStyle: {
            fontFamily: fonts.bodySemiBold,
            fontSize: 16,
          },
          headerRight: () => (
            <View style={styles.headerActions}>
              <Pressable
                accessibilityLabel="Mark alert as read"
                accessibilityRole="button"
                disabled={!canMarkRead}
                onPress={() => void onMarkRead()}
                style={({ pressed }) => [
                  styles.bookmarkButton,
                  showReadDone && styles.headerButtonActive,
                  (!canMarkRead || pressed || isMarkReadBusy) && styles.bookmarkButtonPressed,
                ]}
              >
                {isMarkReadBusy ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : (
                  <Ionicons
                    color={showReadDone ? colors.primary : canMarkRead ? colors.primary : colors.outline}
                    name={showReadDone ? "checkmark-done" : "checkmark-done-outline"}
                    size={20}
                  />
                )}
              </Pressable>
              <Pressable
                accessibilityLabel={
                  typeof isSaved === "boolean" && isSaved ? "Remove bookmark" : "Save job"
                }
                accessibilityRole="button"
                disabled={typeof isSaved !== "boolean" || isBookmarkBusy}
                onPress={() => void onToggleSaved()}
                style={({ pressed }) => [
                  styles.bookmarkButton,
                  (typeof isSaved === "boolean" && isSaved) && styles.headerButtonActive,
                  (pressed || isBookmarkBusy) && styles.bookmarkButtonPressed,
                ]}
              >
                {isBookmarkBusy ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : (
                  <Ionicons color={bookmarkColor} name={bookmarkIcon} size={21} />
                )}
              </Pressable>
            </View>
          ),
        }}
      />

      <GridSurface>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingBottom: isDesktop ? 32 : Math.max(insets.bottom, 16) + 94,
              paddingLeft: isDesktop ? 252 : 20,
              paddingTop: isDesktop ? 32 : 14,
              gap: isDesktop ? 16 : 12,
            },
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
                  <Text style={styles.metaDivider}>â€¢</Text>
                  <Text style={styles.metaText}>{jobWithCompany.employmentType}</Text>
                  {jobWithCompany.salaryRange ? (
                    <>
                      <Text style={styles.metaDivider}>â€¢</Text>
                      <Text style={styles.metaText}>{jobWithCompany.salaryRange}</Text>
                    </>
                  ) : null}
                </View>
                {(showReadDone || saveStateLabel) ? (
                  <View style={styles.feedbackRow}>
                    {showReadDone ? (
                      <View style={styles.feedbackChip}>
                        <Text style={styles.feedbackChipLabel}>Marked read</Text>
                      </View>
                    ) : null}
                    {saveStateLabel ? (
                      <View style={styles.feedbackChip}>
                        <Text style={styles.feedbackChipLabel}>{saveStateLabel}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </Card>

              {isDesktop ? (
                <View style={styles.desktopActions}>
                  <Pressable
                    accessibilityLabel="Mark alert as read"
                    accessibilityRole="button"
                    disabled={!canMarkRead}
                    onPress={() => void onMarkRead()}
                    style={({ pressed }) => [
                      styles.desktopActionButton,
                      showReadDone && styles.headerButtonActive,
                      (!canMarkRead || pressed || isMarkReadBusy) && styles.bookmarkButtonPressed,
                    ]}
                  >
                    {isMarkReadBusy ? (
                      <ActivityIndicator color={colors.primary} size="small" />
                    ) : (
                      <Ionicons
                        color={showReadDone ? colors.primary : canMarkRead ? colors.primary : colors.outline}
                        name={showReadDone ? "checkmark-done" : "checkmark-done-outline"}
                        size={18}
                      />
                    )}
                    <Text style={[styles.desktopActionLabel, showReadDone && { color: colors.primary }]}>
                      {showReadDone ? "Read" : "Mark Read"}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={typeof isSaved === "boolean" && isSaved ? "Remove bookmark" : "Save job"}
                    accessibilityRole="button"
                    disabled={typeof isSaved !== "boolean" || isBookmarkBusy}
                    onPress={() => void onToggleSaved()}
                    style={({ pressed }) => [
                      styles.desktopActionButton,
                      (typeof isSaved === "boolean" && isSaved) && styles.headerButtonActive,
                      (pressed || isBookmarkBusy) && styles.bookmarkButtonPressed,
                    ]}
                  >
                    {isBookmarkBusy ? (
                      <ActivityIndicator color={colors.primary} size="small" />
                    ) : (
                      <Ionicons color={bookmarkColor} name={bookmarkIcon} size={18} />
                    )}
                    <Text style={[styles.desktopActionLabel, (typeof isSaved === "boolean" && isSaved) && { color: colors.primary }]}>
                      {typeof isSaved === "boolean" && isSaved ? "Saved" : "Save"}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!jobWithCompany?.applicationUrl}
                    onPress={() => void onApply()}
                    style={({ pressed }) => [
                      styles.desktopApplyButton,
                      pressed && styles.bookmarkButtonPressed,
                      !jobWithCompany?.applicationUrl && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={styles.desktopApplyLabel}>Apply Now</Text>
                  </Pressable>
                </View>
              ) : null}

              {alert ? <MatchReasonCard reasons={alert.matchReasons} /> : null}

              <View style={styles.bentoGrid}>
                <Card style={styles.bentoCard}>
                  <Text style={styles.bentoTitle}>Role Overview</Text>
                  <View style={styles.bentoBodyBlock}>
                    {segmentParagraphs(jobWithCompany.description).map((paragraph, index) => (
                      <Text key={`description-${index}`} style={styles.bentoBody}>
                        {paragraph}
                      </Text>
                    ))}
                  </View>
                </Card>
                <Card style={styles.bentoCard}>
                  <Text style={styles.bentoTitle}>Requirements</Text>
                  <View style={styles.bentoBodyBlock}>
                    {segmentParagraphs(jobWithCompany.requirements).map((paragraph, index) => (
                      <Text key={`requirements-${index}`} style={styles.bentoBody}>
                        {paragraph}
                      </Text>
                    ))}
                  </View>
                </Card>
              </View>
            </>
          )}
        </ScrollView>
      </GridSurface>

      {!isDesktop && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Button
            disabled={!jobWithCompany?.applicationUrl}
            label="Apply Now"
            onPress={() => void onApply()}
          />
        </View>
      )}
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
  bentoBodyBlock: {
    gap: 10,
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
    borderColor: "rgba(28,27,27,0.15)",
    borderWidth: 1,
    borderRadius: radius.full,
    height: 34,
    justifyContent: "center",
    width: 34,
  },
  bookmarkButtonPressed: {
    opacity: 0.65,
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  headerButtonActive: {
    backgroundColor: "rgba(210,64,49,0.08)",
    borderColor: "rgba(210,64,49,0.35)",
  },
  feedbackRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  feedbackChip: {
    backgroundColor: "rgba(210,64,49,0.12)",
    borderColor: "rgba(210,64,49,0.25)",
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  feedbackChipLabel: {
    color: colors.primary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  desktopActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  desktopActionButton: {
    alignItems: "center",
    borderColor: "rgba(28,27,27,0.15)",
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  desktopActionLabel: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  desktopApplyButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    marginLeft: "auto",
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  desktopApplyLabel: {
    color: colors.surfaceContainerLowest,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});

