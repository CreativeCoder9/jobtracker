import { useAuth } from "@clerk/clerk-expo";
import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import {
  isTrackActionRateLimitError,
  isTrackLimitReachedError,
  MAX_TRACKED_COMPANIES_PER_USER,
} from "../constants/tracking";
import { colors, fonts, radius } from "../constants/theme";
import { CenteredPopup } from "./ui/CenteredPopup";
import { Tag } from "./ui/Tag";

type CompanyCardProps = {
  company: Doc<"companies">;
  spotlight?: boolean;
  highlighted?: boolean;
  onPress?: (companyId: Id<"companies">) => void;
};

function formatFollowers(count: number) {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k`;
  }
  return `${count}`;
}

export function CompanyCard({
  company,
  spotlight = false,
  highlighted = false,
  onPress,
}: CompanyCardProps) {
  const [popup, setPopup] = useState<{ title: string; message: string } | null>(null);
  const { isSignedIn } = useAuth();
  const isTracked = useQuery(api.trackedCompanies.isTracked, { companyId: company._id });
  const trackedCompanies = useQuery(api.trackedCompanies.listTrackedByMe, {});
  const track = useMutation(api.trackedCompanies.track);
  const untrack = useMutation(api.trackedCompanies.untrack);

  const trackingStateKnown = typeof isTracked === "boolean";
  const tracking = isTracked === true;
  const trackedCount = trackedCompanies?.length ?? 0;

  const openPopup = (title: string, message: string) => {
    setPopup({ title, message });
  };

  const toggleTrack = async () => {
    if (!isSignedIn) {
      router.push("/(auth)/sign-in");
      return;
    }
    if (!trackingStateKnown) {
      return;
    }
    try {
      if (tracking) {
        await untrack({ companyId: company._id });
        return;
      }
      if (trackedCount >= MAX_TRACKED_COMPANIES_PER_USER) {
        openPopup(
          "Tracking limit reached",
          `You can only track up to ${MAX_TRACKED_COMPANIES_PER_USER} companies. Untrack one to add a new company.`,
        );
        return;
      }
      await track({ companyId: company._id });
    } catch (error) {
      if (isTrackLimitReachedError(error)) {
        openPopup(
          "Tracking limit reached",
          `You can only track up to ${MAX_TRACKED_COMPANIES_PER_USER} companies. Untrack one to add a new company.`,
        );
        return;
      }
      if (isTrackActionRateLimitError(error)) {
        openPopup(
          "Please wait a moment",
          "You are updating tracked companies too quickly. Try again in a few seconds.",
        );
        return;
      }
      openPopup(
        "Could not update tracking",
        "Something went wrong while updating tracked companies. Please try again.",
      );
      console.warn("Failed to toggle tracked company", error);
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => onPress?.(company._id)}
        style={({ pressed }) => [
          styles.card,
          spotlight && styles.spotlightCard,
          highlighted && styles.highlightedCard,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.topRow}>
          <View style={styles.identity}>
            {company.logoUrl ? (
              <Image source={{ uri: company.logoUrl }} style={styles.logo} />
            ) : (
              <View style={[styles.logo, styles.logoFallback]}>
                <Text style={styles.logoLetter}>{company.name.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.nameWrap}>
              <Text numberOfLines={1} style={styles.name}>
                {company.name}
              </Text>
              <Text style={styles.meta}>{formatFollowers(company.followerCount)} followers</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={!trackingStateKnown}
            onPress={toggleTrack}
            style={({ pressed }) => [
              styles.trackButton,
              tracking && styles.trackingButton,
              pressed && styles.trackButtonPressed,
              !trackingStateKnown && styles.trackButtonDisabled,
            ]}
          >
            <Text style={[styles.trackLabel, tracking && styles.trackingLabel]}>
              {tracking ? "Tracking" : "Track"}
            </Text>
          </Pressable>
        </View>

        <View style={styles.tagsRow}>
          <Tag label={company.industry} />
          <Tag label={`${company.openRoleCount} open roles`} />
        </View>

        <Text numberOfLines={3} style={styles.description}>
          {company.description}
        </Text>

        {spotlight ? (
          <Text style={styles.spotlightLabel}>Spotlight Company</Text>
        ) : null}
      </Pressable>
      <CenteredPopup
        message={popup?.message ?? ""}
        onClose={() => setPopup(null)}
        title={popup?.title ?? ""}
        visible={popup !== null}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 12,
    padding: 16,
    flex: 1,
  },
  spotlightCard: {
    backgroundColor: "#fff8f4",
  },
  highlightedCard: {
    borderColor: colors.secondaryContainer,
    borderWidth: 2,
  },
  pressed: {
    opacity: 0.9,
  },
  topRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  identity: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 10,
    marginRight: 12,
  },
  logo: {
    borderRadius: radius.md,
    height: 44,
    width: 44,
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
    fontSize: 15,
  },
  nameWrap: {
    flex: 1,
  },
  name: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 20,
  },
  meta: {
    color: colors.outline,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  trackButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.14)",
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  trackingButton: {
    backgroundColor: "rgba(210,64,49,0.12)",
    borderColor: "rgba(210,64,49,0.3)",
  },
  trackLabel: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  trackingLabel: {
    color: colors.primary,
  },
  trackButtonPressed: {
    opacity: 0.85,
  },
  trackButtonDisabled: {
    opacity: 0.5,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  description: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
  },
  spotlightLabel: {
    color: colors.primary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
});
