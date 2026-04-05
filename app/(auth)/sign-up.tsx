import { useSignUp } from "@clerk/clerk-expo";
import { Link, router } from "expo-router";
import { useState } from "react";
import {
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

import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { GridSurface } from "../../components/ui/GridSurface";
import { colors, fonts, radius } from "../../constants/theme";

type SignUpStage = "register" | "verify";

export default function SignUpScreen() {
  const { isLoaded, signUp, setActive } = useSignUp();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [stage, setStage] = useState<SignUpStage>("register");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSignUp = async () => {
    if (!isLoaded) {
      return;
    }

    if (!firstName.trim() || !lastName.trim() || !emailAddress.trim() || !password) {
      setError("Please fill in first name, last name, email, and password.");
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
      await signUp.create({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        emailAddress: emailAddress.trim(),
        password,
      });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setStage("verify");
    } catch (err: any) {
      const firstError = err?.errors?.[0]?.message as string | undefined;
      setError(firstError ?? "Unable to create account right now.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerify = async () => {
    if (!isLoaded) {
      return;
    }

    if (!code || code.trim().length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const result = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.location.assign("/");
          return;
        }
        router.replace("/(tabs)");
      } else {
        setError("Verification is incomplete. Please try again.");
      }
    } catch (err: any) {
      const firstError = err?.errors?.[0]?.message as string | undefined;
      setError(firstError ?? "Invalid verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (!isLoaded) return;
    setError(null);
    try {
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setError("Verification code resent. Check your inbox and spam folder.");
    } catch (err: any) {
      const firstError = err?.errors?.[0]?.message as string | undefined;
      setError(firstError ?? "Unable to resend code.");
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
                <Text style={styles.eyebrow}>JobTracker</Text>
                <Text style={styles.title}>{stage === "register" ? "Sign Up" : "Verify Email"}</Text>
                <Text style={styles.subtitle}>
                  {stage === "register"
                    ? "Create your account to start tracking companies and relevant job drops."
                    : "Enter the 6-digit code we sent to your inbox to activate your account."}
                </Text>
              </View>

              <View style={[styles.formColumn, isDesktop && styles.formColumnDesktop]}>
                <Card style={[styles.card, isDesktop && styles.cardDesktop]}>
                  {stage === "register" ? (
                    <>
                      <View style={styles.nameRow}>
                        <View style={[styles.fieldGroup, styles.nameField]}>
                          <Text style={styles.label}>First Name</Text>
                          <TextInput
                            autoCapitalize="words"
                            onChangeText={setFirstName}
                            placeholder="John"
                            placeholderTextColor={colors.onSurfaceVariant}
                            style={styles.input}
                            value={firstName}
                          />
                        </View>
                        <View style={[styles.fieldGroup, styles.nameField]}>
                          <Text style={styles.label}>Last Name</Text>
                          <TextInput
                            autoCapitalize="words"
                            onChangeText={setLastName}
                            placeholder="Smith"
                            placeholderTextColor={colors.onSurfaceVariant}
                            style={styles.input}
                            value={lastName}
                          />
                        </View>
                      </View>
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
                          onSubmitEditing={handleSignUp}
                          placeholder="Minimum 8 characters"
                          placeholderTextColor={colors.onSurfaceVariant}
                          secureTextEntry
                          style={styles.input}
                          value={password}
                        />
                      </View>
                      {error ? <Text style={styles.error}>{error}</Text> : null}
                      <View nativeID="clerk-captcha" />
                      <Button
                        disabled={isSubmitting}
                        label={isSubmitting ? "Creating..." : "Create Account"}
                        onPress={handleSignUp}
                      />
                    </>
                  ) : (
                    <>
                      <View style={styles.fieldGroup}>
                        <Text style={styles.label}>Verification Code</Text>
                        <TextInput
                          keyboardType="number-pad"
                          maxLength={6}
                          onChangeText={setCode}
                          onSubmitEditing={handleVerify}
                          placeholder="123456"
                          placeholderTextColor={colors.onSurfaceVariant}
                          style={styles.input}
                          value={code}
                        />
                      </View>
                      {error ? <Text style={styles.error}>{error}</Text> : null}
                      <View nativeID="clerk-captcha" />
                      <Button
                        disabled={isSubmitting}
                        label={isSubmitting ? "Verifying..." : "Verify Email"}
                        onPress={handleVerify}
                      />
                      <Pressable onPress={handleResendCode} style={{ alignItems: "center", marginTop: 12 }}>
                        <Text style={styles.footerLink}>Resend Code</Text>
                      </Pressable>
                    </>
                  )}
                </Card>

                <View style={[styles.footer, isDesktop && styles.footerDesktop]}>
                  <Text style={styles.footerText}>Already have an account?</Text>
                  <Link asChild href="/(auth)/sign-in">
                    <Pressable>
                      <Text style={styles.footerLink}>Sign in</Text>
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
    maxWidth: 1080,
  },
  header: {
    marginBottom: 24,
  },
  headerDesktop: {
    flex: 1,
    marginBottom: 0,
    maxWidth: 440,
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
    maxWidth: 330,
  },
  card: {
    gap: 16,
  },
  cardDesktop: {
    maxWidth: 520,
    width: "100%",
  },
  formColumn: {
    width: "100%",
  },
  formColumnDesktop: {
    maxWidth: 520,
  },
  nameRow: {
    flexDirection: "row",
    gap: 12,
  },
  nameField: {
    flex: 1,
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
