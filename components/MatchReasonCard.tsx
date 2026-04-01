import { StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "../constants/theme";
import { Card } from "./ui/Card";

type MatchReasonCardProps = {
  reasons: string[];
};

export function MatchReasonCard({ reasons }: MatchReasonCardProps) {
  if (reasons.length === 0) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Why You&apos;re a Match</Text>
      <View style={styles.list}>
        {reasons.slice(0, 3).map((reason) => (
          <View key={reason} style={styles.item}>
            <View style={styles.bullet} />
            <Text style={styles.reason}>{reason}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16,
  },
  title: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  list: {
    gap: 10,
  },
  item: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 10,
  },
  bullet: {
    backgroundColor: colors.primary,
    borderRadius: 9999,
    height: 6,
    marginTop: 7,
    width: 6,
  },
  reason: {
    color: colors.onSurfaceVariant,
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
});
