import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius } from "../../constants/theme";

type CenteredPopupProps = {
  visible: boolean;
  title: string;
  message: string;
  onClose: () => void;
};

export function CenteredPopup({
  visible,
  title,
  message,
  onClose,
}: CenteredPopupProps) {
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.overlay}>
        <View style={styles.popupCard}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}>
            <Text style={styles.buttonLabel}>OK</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  popupCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.lg,
    borderWidth: 1,
    maxWidth: 420,
    padding: 20,
    width: "100%",
  },
  title: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 18,
    lineHeight: 24,
    textAlign: "center",
  },
  message: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
    textAlign: "center",
  },
  button: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    marginTop: 18,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  buttonLabel: {
    color: colors.surfaceContainerLowest,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
