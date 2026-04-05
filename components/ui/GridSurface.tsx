import type { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { ImageBackground } from "react-native";

import { colors } from "../../constants/theme";

const GRID_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="24" fill="none" stroke="rgba(28,27,27,0.05)" stroke-width="1"/></svg>'
  );

type GridSurfaceProps = {
  children: ReactNode;
};

export function GridSurface({ children }: GridSurfaceProps) {
  if (Platform.OS === "web") {
    return (
      <View
        style={[
          styles.background,
          // React Native Web passes unknown CSS properties through to the DOM
          {
            backgroundImage:
              "linear-gradient(to right, rgba(28,27,27,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(28,27,27,0.05) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          } as never,
        ]}
      >
        <View style={styles.content}>{children}</View>
      </View>
    );
  }

  return (
    <ImageBackground
      imageStyle={styles.texture}
      resizeMode="repeat"
      source={{ uri: GRID_SVG }}
      style={styles.background}
    >
      <View style={styles.content}>{children}</View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  texture: {
    opacity: 1,
  },
  content: {
    flex: 1,
  },
});
