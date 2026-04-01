import type { ReactNode } from "react";
import { ImageBackground, StyleSheet, View } from "react-native";

import { colors } from "../../constants/theme";

const GRID_TEXTURE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M0 0H24M0 0V24" fill="none" stroke="rgba(28,27,27,0.05)" stroke-width="1"/></svg>'
  );

type GridSurfaceProps = {
  children: ReactNode;
};

export function GridSurface({ children }: GridSurfaceProps) {
  return (
    <ImageBackground imageStyle={styles.texture} resizeMode="repeat" source={{ uri: GRID_TEXTURE }} style={styles.background}>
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
