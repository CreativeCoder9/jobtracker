import { useAuth } from "@clerk/clerk-expo";
import { useQuery } from "convex/react";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassHeader } from "../../components/ui/GlassHeader";
import { GridSurface } from "../../components/ui/GridSurface";
import { Tag } from "../../components/ui/Tag";
import { api } from "../../convex/_generated/api";
import { colors, fonts, radius } from "../../constants/theme";

export default function JobsScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const groupedJobsQuery = useQuery(api.jobs.listByMyCrawlKeys, isSignedIn ? {} : "skip");
  const savedJobsQuery = useQuery(api.savedJobs.listMySaved, isSignedIn ? {} : "skip");
  const groups = groupedJobsQuery ?? [];
  const savedJobs = savedJobsQuery ?? [];
  const totalJobs = groups.reduce((count, group) => count + group.jobs.length, 0);

  if (!isLoaded) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <GlassHeader title="Jobs" />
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
          {!isSignedIn ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Sign in to view your job board</Text>
              <Text style={styles.emptyBody}>
                See matched opportunities from companies you follow, organized in one place.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/(auth)/sign-in")}
                style={({ pressed }) => [styles.action, pressed && styles.pressed]}
              >
                <Text style={styles.actionLabel}>Sign In</Text>
              </Pressable>
            </View>
          ) : groupedJobsQuery === undefined || savedJobsQuery === undefined ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Loading jobs...</Text>
            </View>
          ) : (
            <>
              <View style={styles.heroCard}>
                <Text style={styles.kicker}>Opportunity Pipeline</Text>
                <Text style={styles.heroTitle}>Your Job Board</Text>
                <Text style={styles.heroBody}>
                  {totalJobs} opportunities across {groups.length} followed companies.
                </Text>
              </View>

              <View style={styles.savedSection}>
                <View style={styles.savedHeader}>
                  <Text style={styles.savedTitle}>Saved Jobs</Text>
                  <Tag label={`${savedJobs.length} saved`} />
                </View>
                {savedJobs.length > 0 ? (
                  <View style={styles.savedList}>
                    {savedJobs.map((item) => (
                      <Pressable
                        accessibilityRole="button"
                        key={item._id}
                        onPress={() => router.push(`/job/${item.job._id}`)}
                        style={({ pressed }) => [styles.savedItem, pressed && styles.pressed]}
                      >
                        <Text numberOfLines={2} style={styles.savedItemTitle}>
                          {item.job.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.savedItemMeta}>
                          {item.company?.name ?? "Unknown Company"}
                        </Text>
                        <Text numberOfLines={1} style={styles.savedItemMeta}>
                          {item.job.location}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <View style={styles.savedEmptyCard}>
                    <Text style={styles.savedEmptyTitle}>No saved jobs found</Text>
                    <Text style={styles.savedEmptyBody}>
                      Save jobs from role details to pin them here.
                    </Text>
                  </View>
                )}
              </View>

              {groups.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No jobs found yet</Text>
                  <Text style={styles.emptyBody}>
                    Follow more companies to expand your pipeline and discover new opportunities.
                  </Text>
                </View>
              ) : (
                groups.map((group) => (
                  <View key={group.company._id} style={styles.companyBlock}>
                    <View style={styles.companyHeader}>
                      <Text style={styles.companyName}>{group.company.name}</Text>
                      <Tag label={`${group.jobs.length} jobs`} />
                    </View>
                    <View style={styles.jobList}>
                      {group.jobs.map((job) => (
                        <Pressable
                          accessibilityRole="button"
                          key={job._id}
                          onPress={() => router.push(`/job/${job._id}`)}
                          style={({ pressed }) => [styles.jobCard, pressed && styles.pressed]}
                        >
                          <View style={styles.jobTop}>
                            <Text numberOfLines={2} style={styles.jobTitle}>
                              {job.title}
                            </Text>
                            <View style={styles.jobKeyBadge}>
                              <Text style={styles.jobKeyBadgeLabel}>active role</Text>
                            </View>
                          </View>
                          <Text style={styles.jobMeta}>
                            {job.location} {"\u2022"} {job.employmentType}
                          </Text>
                          {job.salaryRange ? <Text style={styles.jobSalary}>{job.salaryRange}</Text> : null}
                          <Text numberOfLines={2} style={styles.jobDescription}>
                            {job.description}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))
              )}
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
    gap: 16,
    paddingHorizontal: 20,
  },
  heroCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 8,
    padding: 16,
  },
  kicker: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  heroTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 22,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  heroBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  savedSection: {
    gap: 10,
  },
  savedHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  savedTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 18,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  savedList: {
    gap: 10,
  },
  savedItem: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 4,
    padding: 14,
  },
  savedItemTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
  savedItemMeta: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
  savedEmptyCard: {
    backgroundColor: "rgba(210,64,49,0.08)",
    borderColor: "rgba(210,64,49,0.35)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 6,
    padding: 14,
  },
  savedEmptyTitle: {
    color: colors.primary,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    textTransform: "uppercase",
  },
  savedEmptyBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
  companyBlock: {
    gap: 10,
  },
  companyHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  companyName: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 18,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  jobList: {
    gap: 10,
  },
  jobCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 8,
    padding: 14,
  },
  jobTop: {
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
    lineHeight: 20,
  },
  jobKeyBadge: {
    backgroundColor: "rgba(210,64,49,0.12)",
    borderColor: "rgba(210,64,49,0.24)",
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  jobKeyBadgeLabel: {
    color: colors.primary,
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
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
  jobDescription: {
    color: colors.onSurfaceVariant,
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
    gap: 8,
    padding: 18,
  },
  emptyTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    textAlign: "center",
  },
  emptyBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  action: {
    alignItems: "center",
    borderColor: "rgba(28,27,27,0.14)",
    borderRadius: radius.full,
    borderWidth: 1,
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  actionLabel: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  pressed: {
    opacity: 0.85,
  },
});
