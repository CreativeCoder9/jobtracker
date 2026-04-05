import { StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius } from "../constants/theme";

type InsightsBentoProps = {
  activeLeads: number;
  marketEdgePercent: number;
};

type MetricCardProps = {
  value: string;
  label: string;
  helperText?: string;
  tone?: "warm" | "cool";
};

function MetricCard({ value, label, helperText, tone = "warm" }: MetricCardProps) {
  const valueStyle = tone === "cool" ? styles.valueCool : styles.valueWarm;

  return (
    <View style={styles.metricCard}>
      <Text style={[styles.metricValue, valueStyle]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      {helperText ? <Text style={styles.metricHelper}>{helperText}</Text> : null}
    </View>
  );
}

export function InsightsBento({ activeLeads, marketEdgePercent }: InsightsBentoProps) {
  return (
    <View style={styles.grid}>
      <MetricCard
        label="Active Leads"
        value={`${activeLeads}`}
        helperText="Counts your unread job alerts that still need your attention."
        tone="warm"
      />
      <MetricCard
        label="Market Edge"
        value={`${Math.max(0, Math.min(100, marketEdgePercent))}%`}
        helperText="Share of your tracked companies are sending relevant alerts."
        tone="cool"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  metricCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    flexBasis: "48%",
    flexGrow: 1,
    minHeight: 128,
    minWidth: 140,
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  metricValue: {
    fontFamily: fonts.headline,
    fontSize: 34,
    letterSpacing: 0.5,
    lineHeight: 38,
    textTransform: "uppercase",
  },
  valueWarm: {
    color: colors.primary,
  },
  valueCool: {
    color: colors.secondary,
  },
  metricLabel: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.9,
    marginTop: 10,
    textTransform: "uppercase",
  },
  metricHelper: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
});
