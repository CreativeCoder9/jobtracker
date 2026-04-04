import type { Id } from "../convex/_generated/dataModel";
import { Pressable, StyleSheet, Text, View, Image } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { colors, fonts, radius } from "../constants/theme";
import { Tag } from "./ui/Tag";

type AlertCompany = {
  name?: string;
  logoUrl?: string;
} | null;

type AlertJob = {
  _id: Id<"jobs">;
  title: string;
};

type AlertCardData = {
  _id: Id<"jobAlerts">;
  _creationTime: number;
  isRead: boolean;
  relevanceScore: number;
  job: AlertJob;
  company: AlertCompany;
};

type JobAlertCardProps = {
  alert: AlertCardData;
  onPress: (alertId: Id<"jobAlerts">, jobId: Id<"jobs">) => void;
};

function toRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diffMs < hour) {
    const minutes = Math.max(1, Math.floor(diffMs / minute));
    return `${minutes}m ago`;
  }

  if (diffMs < day) {
    const hours = Math.max(1, Math.floor(diffMs / hour));
    return `${hours}h ago`;
  }

  const days = Math.max(1, Math.floor(diffMs / day));
  return `${days}d ago`;
}

function scoreColor(score: number) {
  if (score >= 85) {
    return colors.secondaryContainer;
  }
  if (score >= 70) {
    return colors.primaryContainer;
  }
  return colors.outline;
}

export function JobAlertCard({ alert, onPress }: JobAlertCardProps) {
  const ringSize = 56;
  const strokeWidth = 6;
  const radiusValue = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radiusValue;
  const clampedScore = Math.min(100, Math.max(0, alert.relevanceScore));
  const progress = (clampedScore / 100) * circumference;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(alert._id, alert.job._id)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.left}>
        {alert.company?.logoUrl ? (
          <Image source={{ uri: alert.company.logoUrl }} style={styles.logo} />
        ) : (
          <View style={[styles.logo, styles.logoFallback]}>
            <Text style={styles.logoLetter}>
              {alert.company?.name?.charAt(0)?.toUpperCase() ?? "C"}
            </Text>
          </View>
        )}
        <View style={styles.textBlock}>
          <View style={styles.topRow}>
            <Text numberOfLines={1} style={styles.company}>
              {alert.company?.name ?? "Company"}
            </Text>
            {!alert.isRead ? (
              <Tag
                label="New"
                style={styles.newTag}
                textStyle={styles.newTagLabel}
              />
            ) : null}
          </View>
          <Text numberOfLines={2} style={styles.title}>
            {alert.job.title}
          </Text>
          <Text style={styles.time}>{toRelativeTime(alert._creationTime)}</Text>
        </View>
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
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 16,
  },
  pressed: {
    opacity: 0.88,
  },
  left: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
    marginRight: 12,
  },
  logo: {
    borderRadius: radius.md,
    height: 48,
    width: 48,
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
  textBlock: {
    flex: 1,
    gap: 4,
    justifyContent: "center",
  },
  topRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  company: {
    color: colors.onSurfaceVariant,
    flexShrink: 1,
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  title: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 20,
  },
  time: {
    color: colors.outline,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  newTag: {
    backgroundColor: "rgba(210,64,49,0.12)",
    borderColor: "rgba(210,64,49,0.2)",
    minHeight: 22,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  newTagLabel: {
    color: colors.primary,
    fontSize: 9,
    letterSpacing: 0.7,
  },
  scoreWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  scoreLabelWrap: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreValue: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
});
