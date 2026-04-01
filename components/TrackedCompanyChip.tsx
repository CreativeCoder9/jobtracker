import type { Id } from "../convex/_generated/dataModel";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius } from "../constants/theme";

type TrackedCompany = {
  _id: Id<"companies">;
  name: string;
  logoUrl?: string;
  followerCount: number;
};

type TrackedCompanyChipProps = {
  company: TrackedCompany;
  onPress?: (companyId: Id<"companies">) => void;
};

function formatFollowers(value: number) {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return `${value}`;
}

export function TrackedCompanyChip({ company, onPress }: TrackedCompanyChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress?.(company._id)}
      style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
    >
      {company.logoUrl ? (
        <Image source={{ uri: company.logoUrl }} style={styles.logo} />
      ) : (
        <View style={[styles.logo, styles.logoFallback]}>
          <Text style={styles.logoLetter}>{company.name.charAt(0).toUpperCase()}</Text>
        </View>
      )}
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.name}>
          {company.name}
        </Text>
        <Text style={styles.meta}>{formatFollowers(company.followerCount)} followers</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: "row",
    maxWidth: 220,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pressed: {
    opacity: 0.88,
  },
  logo: {
    borderRadius: radius.full,
    height: 36,
    width: 36,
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
    fontSize: 12,
  },
  copy: {
    flexShrink: 1,
    marginLeft: 10,
  },
  name: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
  },
  meta: {
    color: colors.outline,
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
  },
});
