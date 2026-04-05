import { useSignIn } from "@clerk/clerk-expo";
import { Link, router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { GridSurface } from "../../components/ui/GridSurface";
import { colors, fonts, radius } from "../../constants/theme";

export default function SignInScreen() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSignIn = async () => {
    if (!isLoaded) {
      return;
    }

    if (!emailAddress.trim() || !password) {
      setError("Please fill in both email and password.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const result = await signIn.create({
        identifier: emailAddress.trim(),
        password,
      });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.location.assign("/");
          return;
        }
        router.replace("/(tabs)");
      } else {
        setError("Sign-in requires additional steps. Please try again.");
      }
    } catch (err: any) {
      const firstError = err?.errors?.[0]?.message as string | undefined;
      setError(firstError ?? "Unable to sign in. Please check your credentials.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <GridSurface>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardView}
        >
          <View style={[styles.container, isDesktop && styles.containerDesktop]}>
            <View style={[styles.contentWrap, isDesktop && styles.contentWrapDesktop]}>
              <View style={[styles.header, isDesktop && styles.headerDesktop]}>
                <Text style={styles.eyebrow}>Welcome Back</Text>
                <Text style={styles.title}>Sign In</Text>
                <Text style={styles.subtitle}>Track dream companies and get role alerts that fit you.</Text>
              </View>

              <View style={[styles.formColumn, isDesktop && styles.formColumnDesktop]}>
                <Card style={[styles.card, isDesktop && styles.cardDesktop]}>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Email</Text>
                    <TextInput
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      onChangeText={setEmailAddress}
                      placeholder="you@company.com"
                      placeholderTextColor={colors.onSurfaceVariant}
                      style={styles.input}
                      value={emailAddress}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Password</Text>
                    <TextInput
                      autoCapitalize="none"
                      onChangeText={setPassword}
                      onSubmitEditing={handleSignIn}
                      placeholder="Minimum 8 characters"
                      placeholderTextColor={colors.onSurfaceVariant}
                      secureTextEntry
                      style={styles.input}
                      value={password}
                    />
                  </View>

                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <View nativeID="clerk-captcha" />

                  <Button disabled={isSubmitting} label={isSubmitting ? "Signing In..." : "Sign In"} onPress={handleSignIn} />

                  {!isLoaded ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color={colors.secondary} />
                      <Text style={styles.loadingLabel}>Preparing secure session</Text>
                    </View>
                  ) : null}
                </Card>

                <View style={[styles.footer, isDesktop && styles.footerDesktop]}>
                  <Text style={styles.footerText}>New here?</Text>
                  <Link asChild href="/(auth)/sign-up">
                    <Pressable>
                      <Text style={styles.footerLink}>Create an account</Text>
                    </Pressable>
                  </Link>
                </View>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GridSurface>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  containerDesktop: {
    alignItems: "center",
    paddingHorizontal: 32,
  },
  contentWrap: {
    width: "100%",
  },
  contentWrapDesktop: {
    alignItems: "center",
    flexDirection: "row",
    gap: 40,
    justifyContent: "space-between",
    maxWidth: 1024,
  },
  header: {
    marginBottom: 24,
  },
  headerDesktop: {
    flex: 1,
    marginBottom: 0,
    maxWidth: 420,
  },
  eyebrow: {
    color: colors.secondary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    letterSpacing: 1.4,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  title: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 40,
    letterSpacing: 0.6,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  subtitle: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 320,
  },
  card: {
    gap: 16,
  },
  cardDesktop: {
    maxWidth: 460,
    width: "100%",
  },
  formColumn: {
    width: "100%",
  },
  formColumnDesktop: {
    maxWidth: 460,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  input: {
    backgroundColor: colors.surfaceContainerLow,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.xl,
    borderWidth: 1,
    color: colors.onSurface,
    fontFamily: fonts.body,
    fontSize: 15,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  error: {
    color: colors.error,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  loadingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  loadingLabel: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 12,
  },
  footer: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    marginTop: 20,
  },
  footerDesktop: {
    marginTop: 24,
  },
  footerText: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
  },
  footerLink: {
    color: colors.secondary,
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
});
