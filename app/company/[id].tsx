import { useMutation, useQuery } from "convex/react";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "../../components/ui/Card";
import { GridSurface } from "../../components/ui/GridSurface";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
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
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const [isTrackBusy, setIsTrackBusy] = useState(false);

  const paramId = params.id;
  const companyIdValue = Array.isArray(paramId) ? paramId[0] : paramId;
  const companyId = companyIdValue as Id<"companies"> | undefined;

  const company = useQuery(api.companies.getById, companyId ? { companyId } : "skip");
  const relevantJobs = useQuery(
    api.jobs.listRelevantByCompanyForMe,
    companyId ? { companyId } : "skip",
  );
  const isTracked = useQuery(api.trackedCompanies.isTracked, companyId ? { companyId } : "skip");

  const track = useMutation(api.trackedCompanies.track);

  const onTrack = async () => {
    if (!companyId || isTrackBusy || isTracked === true) {
      return;
    }
    try {
      setIsTrackBusy(true);
      await track({ companyId });
    } finally {
      setIsTrackBusy(false);
    }
  };

  const isLoading = companyId && (company === undefined || relevantJobs === undefined);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerShown: false,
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
        <View style={[styles.content, {
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 16) + 10,
          paddingLeft: isDesktop ? 252 : 20
        }]}>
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
          ) : (relevantJobs?.length ?? 0) === 0 ? (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No relevant jobs available yet</Text>
              <Text style={styles.emptyBody}>
                Press Track for this company and we will fill in relevant jobs from existing crawl data when available.
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={isTracked === true || isTrackBusy}
                onPress={() => void onTrack()}
                style={({ pressed }) => [
                  styles.trackButton,
                  (pressed || isTrackBusy) && styles.trackButtonPressed,
                  (isTracked === true || isTrackBusy) && styles.trackButtonDisabled,
                ]}
              >
                <Text style={styles.trackButtonLabel}>
                  {isTracked === true ? "Tracking" : isTrackBusy ? "Tracking..." : "Track Company"}
                </Text>
              </Pressable>
            </Card>
          ) : (
            <FlatList
              contentContainerStyle={styles.listContent}
              data={relevantJobs}
              keyExtractor={(item) => item._id}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/job/${item._id}`)}
                  style={({ pressed }) => [styles.jobCard, pressed && styles.jobCardPressed]}
                >
                  <View style={styles.jobTopRow}>
                    <Text numberOfLines={2} style={styles.jobTitle}>
                      {item.title}
                    </Text>
                    <View
                      style={[
                        styles.scoreBadge,
                        { borderColor: scoreColor(item.relevanceScore) },
                      ]}
                    >
                      <Text style={[styles.scoreBadgeLabel, { color: scoreColor(item.relevanceScore) }]}>
                        {item.relevanceScore}%
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.jobMeta}>
                    {item.location} {"\u2022"} {item.employmentType}
                  </Text>
                  {item.matchReasons.length > 0 ? (
                    <Text numberOfLines={2} style={styles.jobReason}>
                      {item.matchReasons[0]}
                    </Text>
                  ) : null}
                </Pressable>
              )}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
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
    flex: 1,
    paddingHorizontal: 20,
  },
  listContent: {
    gap: 10,
    paddingBottom: 20,
  },
  jobCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 8,
    padding: 14,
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
  scoreBadge: {
    borderRadius: radius.full,
    borderWidth: 1.5,
    minWidth: 56,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  scoreBadgeLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.4,
    textAlign: "center",
  },
  jobMeta: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    textTransform: "uppercase",
  },
  jobReason: {
    color: colors.secondary,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 10,
    marginTop: 8,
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
  trackButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    justifyContent: "center",
    marginTop: 4,
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  trackButtonLabel: {
    color: colors.surfaceContainerLowest,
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
