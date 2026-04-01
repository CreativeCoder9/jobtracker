import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius } from "../../constants/theme";

type TagProps = {
  label: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

export function Tag({ label, style, textStyle }: TagProps) {
  return (
    <View style={[styles.tag, style]}>
      <Text style={[styles.label, textStyle]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: "rgba(28,27,27,0.08)",
    justifyContent: "center",
    minHeight: 30,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  label: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
