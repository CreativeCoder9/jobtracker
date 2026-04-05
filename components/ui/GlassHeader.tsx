import type { ReactNode } from "react";
import { BlurView } from "expo-blur";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts } from "../../constants/theme";

type GlassHeaderProps = {
  title: string;
  right?: ReactNode;
};

export function GlassHeader({ title, right }: GlassHeaderProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  if (width >= 768) {
    return null;
  }

  return (
    <View style={[styles.wrapper, { paddingTop: insets.top }]}>
      <BlurView intensity={80} style={StyleSheet.absoluteFill} />
      <View style={styles.overlay} />
      <View style={styles.row}>
        <View style={styles.sideSlot} />
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <View style={styles.sideSlot}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: "rgba(255,255,255,0.8)",
    borderBottomColor: "rgba(28,27,27,0.1)",
    borderBottomWidth: 1,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 20,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.8)",
  },
  row: {
    alignSelf: "center",
    maxWidth: 1024,
    width: "100%",
    alignItems: "center",
    flexDirection: "row",
    height: 64,
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  sideSlot: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 40,
  },
  title: {
    color: colors.primary,
    flex: 1,
    fontFamily: fonts.headline,
    fontSize: 20,
    letterSpacing: 0.4,
    textAlign: "center",
    textTransform: "uppercase",
  },
});
