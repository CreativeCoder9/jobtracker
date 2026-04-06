import { useSignIn } from "@clerk/clerk-expo";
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

type ResetStage = "request_code" | "verify_code" | "set_password";

export default function ForgotPasswordScreen() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [stage, setStage] = useState<ResetStage>("request_code");
  const [emailAddress, setEmailAddress] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const completeSession = async (createdSessionId: string | null) => {
    if (!setActive) {
      setError("Authentication is still loading. Please try again.");
      return;
    }
    if (!createdSessionId) {
      setError("Unable to activate session. Please try again.");
      return;
    }
    await setActive({ session: createdSessionId });
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.location.assign("/");
      return;
    }
    router.replace("/(tabs)");
  };

  const handleSendCode = async () => {
    if (!isLoaded) return;

    if (!emailAddress.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await signIn.create({
        strategy: "reset_password_email_code" as any,
        identifier: emailAddress.trim(),
      });

      setStage("verify_code");
    } catch (err: any) {
      const firstError = err?.errors?.[0]?.message as string | undefined;
      setError(firstError ?? "Unable to send reset code right now.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!isLoaded) return;

    if (!code.trim()) {
      setError("Please enter the verification code.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const result = await signIn.attemptFirstFactor({
        strategy: "reset_password_email_code" as any,
        code: code.trim(),
      } as any);

      if (result.status === "needs_new_password") {
        setStage("set_password");
        return;
      }

      if (result.status === "complete") {
        await completeSession(result.createdSessionId);
        return;
      }

      if (result.status === "needs_second_factor") {
        setError("Password reset verified. Complete sign-in from the Sign In screen with your second factor.");
        return;
      }

      setError(`Verification is not complete yet (status: ${result.status}).`);
    } catch (err: any) {
      const firstError = err?.errors?.[0]?.message as string | undefined;
      setError(firstError ?? "Invalid verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetPassword = async () => {
    if (!isLoaded) return;

    if (!newPassword || newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const result = await signIn.resetPassword({
        password: newPassword,
        signOutOfOtherSessions: true,
      } as any);

      if (result.status === "complete") {
        await completeSession(result.createdSessionId);
        return;
      }

      if (result.status === "needs_second_factor") {
        setError("Password changed. Complete sign-in from the Sign In screen using your second factor.");
        return;
      }

      setError(`Password reset is not complete yet (status: ${result.status}).`);
    } catch (err: any) {
      const firstError = err?.errors?.[0]?.message as string | undefined;
      setError(firstError ?? "Unable to set new password.");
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
                <Text style={styles.eyebrow}>Account Recovery</Text>
                <Text style={styles.title}>Reset Password</Text>
                <Text style={styles.subtitle}>
                  {stage === "request_code"
                    ? "Enter your email and we will send you a reset code."
                    : stage === "verify_code"
                      ? "Enter the verification code from your email."
                      : "Set a strong new password for your account."}
                </Text>
              </View>

              <View style={[styles.formColumn, isDesktop && styles.formColumnDesktop]}>
                <Card style={[styles.card, isDesktop && styles.cardDesktop]}>
                  {stage === "request_code" ? (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Email</Text>
                      <TextInput
                        autoCapitalize="none"
                        autoComplete="email"
                        keyboardType="email-address"
                        onChangeText={setEmailAddress}
                        onSubmitEditing={handleSendCode}
                        placeholder="you@company.com"
                        placeholderTextColor={colors.onSurfaceVariant}
                        style={styles.input}
                        value={emailAddress}
                      />
                    </View>
                  ) : null}

                  {stage === "verify_code" ? (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Verification Code</Text>
                      <TextInput
                        keyboardType="number-pad"
                        maxLength={8}
                        onChangeText={setCode}
                        onSubmitEditing={handleVerifyCode}
                        placeholder="Enter code"
                        placeholderTextColor={colors.onSurfaceVariant}
                        style={styles.input}
                        value={code}
                      />
                    </View>
                  ) : null}

                  {stage === "set_password" ? (
                    <>
                      <View style={styles.fieldGroup}>
                        <Text style={styles.label}>New Password</Text>
                        <TextInput
                          autoCapitalize="none"
                          onChangeText={setNewPassword}
                          placeholder="Minimum 8 characters"
                          placeholderTextColor={colors.onSurfaceVariant}
                          secureTextEntry
                          style={styles.input}
                          value={newPassword}
                        />
                      </View>
                      <View style={styles.fieldGroup}>
                        <Text style={styles.label}>Confirm Password</Text>
                        <TextInput
                          autoCapitalize="none"
                          onChangeText={setConfirmPassword}
                          onSubmitEditing={handleSetPassword}
                          placeholder="Re-enter password"
                          placeholderTextColor={colors.onSurfaceVariant}
                          secureTextEntry
                          style={styles.input}
                          value={confirmPassword}
                        />
                      </View>
                    </>
                  ) : null}

                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <View nativeID="clerk-captcha" />

                  <Button
                    disabled={isSubmitting}
                    label={
                      isSubmitting
                        ? "Please wait..."
                        : stage === "request_code"
                          ? "Send Reset Code"
                          : stage === "verify_code"
                            ? "Verify Code"
                            : "Set New Password"
                    }
                    onPress={
                      stage === "request_code"
                        ? handleSendCode
                        : stage === "verify_code"
                          ? handleVerifyCode
                          : handleSetPassword
                    }
                  />
                </Card>

                <View style={styles.footer}>
                  <Text style={styles.footerText}>Remembered your password?</Text>
                  <Link asChild href="/(auth)/sign-in">
                    <Pressable>
                      <Text style={styles.footerLink}>Back to Sign In</Text>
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
  footer: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    marginTop: 20,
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
