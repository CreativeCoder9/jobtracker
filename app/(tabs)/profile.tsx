import { useAuth, useClerk } from "@clerk/clerk-expo";
import { useMutation, useQuery } from "convex/react";
import { Redirect, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { GlassHeader } from "../../components/ui/GlassHeader";
import { GridSurface } from "../../components/ui/GridSurface";
import { Tag } from "../../components/ui/Tag";
import { api } from "../../convex/_generated/api";
import { colors, fonts, radius } from "../../constants/theme";
import { useCurrentUser } from "../../hooks/useCurrentUser";
import { usePushNotifications } from "../../hooks/usePushNotifications";

const locationOptions = [
  { label: "Remote", value: "remote" as const },
  { label: "Hybrid", value: "hybrid" as const },
  { label: "On-site", value: "onsite" as const },
];

const positionLevelOptions = [
  { label: "Intern", value: "intern" as const },
  { label: "Junior", value: "junior" as const },
  { label: "Mid", value: "mid" as const },
  { label: "Senior", value: "senior" as const },
];

export default function ProfileScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  usePushNotifications();

  const { signOut } = useClerk();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const { user, isLoading } = useCurrentUser();
  const upsertUser = useMutation(api.users.upsertUser);
  const updateProfile = useMutation(api.users.updateProfile);
  const addCustomTargetRole = useMutation(api.users.addCustomTargetRole);
  const targetRolesQuery = useQuery(api.users.listTargetRoles);
  const targetRoles = useMemo(() => targetRolesQuery ?? [], [targetRolesQuery]);
  const savedJobs = useQuery(api.savedJobs.listMySaved) ?? [];

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [targetRoleKey, setTargetRoleKey] = useState("");
  const [roleQuery, setRoleQuery] = useState("");
  const [isRolePickerOpen, setIsRolePickerOpen] = useState(false);
  const [isAddingRole, setIsAddingRole] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [positionLevel, setPositionLevel] = useState<
    "intern" | "junior" | "mid" | "senior" | ""
  >("");
  const [degree, setDegree] = useState("");
  const [locationPreference, setLocationPreference] =
    useState<"remote" | "hybrid" | "onsite">("remote");
  const [locationCity, setLocationCity] = useState("");
  const [locationCountry, setLocationCountry] = useState("");
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");

  const userKey = useMemo(() => user?._id ?? null, [user?._id]);

  useEffect(() => {
    if (!user) {
      return;
    }

    setFirstName(user.firstName ?? "");
    setLastName(user.lastName ?? "");
    setTargetRoleKey(user.targetRoleKey ?? "");
    setIsRolePickerOpen(!(user.targetRoleKey ?? ""));
    setRoleQuery("");
    setPositionLevel(user.positionLevel ?? "");
    setDegree(user.degree ?? "");
    setSkills(user.skills ?? []);
    setLocationPreference(user.locationPreference ?? "remote");
    setLocationCity(user.locationCity ?? "");
    setLocationCountry(user.locationCountry ?? "");
    setEmailNotificationsEnabled(user.emailNotificationsEnabled ?? true);
  }, [userKey, user]);

  const selectedRoleLabel = useMemo(() => {
    return targetRoles.find((role) => role.key === targetRoleKey)?.label ?? "";
  }, [targetRoles, targetRoleKey]);

  const normalizedRoleQuery = roleQuery.trim().toLowerCase();
  const hasReachedRoleSearchThreshold = normalizedRoleQuery.length >= 3;

  const filteredRoles = useMemo(() => {
    if (!hasReachedRoleSearchThreshold) {
      return [];
    }
    return targetRoles.filter((role) =>
      role.label.toLowerCase().includes(normalizedRoleQuery),
    );
  }, [hasReachedRoleSearchThreshold, normalizedRoleQuery, targetRoles]);

  const customRoleCandidate = useMemo(() => {
    if (!hasReachedRoleSearchThreshold) {
      return null;
    }

    const trimmed = roleQuery.trim();
    if (!trimmed) {
      return null;
    }

    const exists = targetRoles.some(
      (role) => role.label.toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      return null;
    }

    return trimmed;
  }, [hasReachedRoleSearchThreshold, roleQuery, targetRoles]);

  const resetSaveState = () => {
    if (roleError) {
      setRoleError(null);
    }
    if (saveState !== "idle") {
      setSaveState("idle");
    }
  };

  const onAddCustomRole = async () => {
    if (!customRoleCandidate || isAddingRole) {
      return;
    }

    try {
      setIsAddingRole(true);
      setRoleError(null);
      const result = await addCustomTargetRole({
        label: customRoleCandidate,
      });
      setTargetRoleKey(result.key);
      setRoleQuery("");
      setIsRolePickerOpen(false);
      resetSaveState();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add role";
      setRoleError(message);
    } finally {
      setIsAddingRole(false);
    }
  };

  const addSkill = () => {
    const nextSkill = skillInput.trim();
    if (!nextSkill) {
      return;
    }

    const exists = skills.some((skill) => skill.toLowerCase() === nextSkill.toLowerCase());
    if (exists) {
      setSkillInput("");
      return;
    }

    setSkills((prev) => [...prev, nextSkill]);
    setSkillInput("");
    resetSaveState();
  };

  const removeSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((skill) => skill !== skillToRemove));
    resetSaveState();
  };

  const onSave = async () => {
    try {
      setIsSaving(true);
      setSaveState("idle");

      if (!user) {
        await upsertUser({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          name: `${firstName.trim()} ${lastName.trim()}`.trim() || undefined,
        });
      }

      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        targetRoleKey: targetRoleKey || undefined,
        positionLevel: positionLevel || undefined,
        degree: degree.trim() || undefined,
        skills,
        locationPreference,
        locationCity: locationPreference === "onsite" ? locationCity.trim() : "",
        locationCountry: locationPreference === "onsite" ? locationCountry.trim() : "",
        emailNotificationsEnabled,
      });

      setSaveState("saved");
    } catch (error) {
      console.error("Failed to update profile", error);
      setSaveState("error");
    } finally {
      setIsSaving(false);
    }
  };

  const onSignOut = async () => {
    try {
      setIsSigningOut(true);
      await signOut();
      router.replace("/(auth)/sign-in");
    } catch (error) {
      console.error("Failed to sign out", error);
    } finally {
      setIsSigningOut(false);
    }
  };

  const isSaveDisabled = isLoading || isSaving;

  if (!isLoaded) {
    return null;
  }

  if (!isSignedIn) {
    return <Redirect href={"/(auth)/sign-in" as never} />;
  }

  return (
    <View style={styles.screen}>
      <GlassHeader title="Your Profile" />
      <GridSurface>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: isDesktop ? 32 : insets.top + 88,
              paddingLeft: isDesktop ? 252 : 20,
              paddingBottom: 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.heroCard}>
            <Text style={styles.kicker}>Define Your Target Roles</Text>
            <Text style={styles.heroTitle}>Build your ideal opportunity profile.</Text>
            <Text style={styles.heroBody}>
              Set your title, core skills, and location preferences so JobTracker can rank alerts with higher precision.
            </Text>
          </Card>

          <Card style={styles.formCard}>
            <View style={styles.nameRow}>
              <View style={[styles.formGroup, styles.nameField]}>
                <Text style={styles.label}>First Name</Text>
                <TextInput
                  autoCapitalize="words"
                  onChangeText={(value) => {
                    setFirstName(value);
                    resetSaveState();
                  }}
                  placeholder="First name"
                  placeholderTextColor={colors.outline}
                  style={styles.input}
                  value={firstName}
                />
              </View>
              <View style={[styles.formGroup, styles.nameField]}>
                <Text style={styles.label}>Last Name</Text>
                <TextInput
                  autoCapitalize="words"
                  onChangeText={(value) => {
                    setLastName(value);
                    resetSaveState();
                  }}
                  placeholder="Last name"
                  placeholderTextColor={colors.outline}
                  style={styles.input}
                  value={lastName}
                />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Target Role</Text>
              {!isRolePickerOpen && selectedRoleLabel ? (
                <View style={styles.roleSelectionRow}>
                  <View style={styles.roleSelectedBadge}>
                    <Text style={styles.roleSelectedText}>{selectedRoleLabel}</Text>
                  </View>
                  <Button
                    label="Change"
                    onPress={() => {
                      setIsRolePickerOpen(true);
                      setRoleQuery("");
                    }}
                    variant="ghost"
                  />
                </View>
              ) : null}

              {isRolePickerOpen ? (
                <View style={styles.rolePicker}>
                  <TextInput
                    autoCapitalize="words"
                    onChangeText={(value) => {
                      setRoleQuery(value);
                      resetSaveState();
                    }}
                    placeholder="Search target role"
                    placeholderTextColor={colors.outline}
                    style={styles.input}
                    value={roleQuery}
                  />
                  <View style={styles.roleOptions}>
                    {!hasReachedRoleSearchThreshold ? (
                      <Text style={styles.helperText}>
                        Type at least 3 characters to search roles.
                      </Text>
                    ) : null}
                    {filteredRoles.slice(0, 8).map((role) => (
                      <Pressable
                        accessibilityRole="button"
                        key={role.key}
                        onPress={() => {
                          setTargetRoleKey(role.key);
                          setRoleQuery("");
                          setIsRolePickerOpen(false);
                          resetSaveState();
                        }}
                        style={({ pressed }) => [
                          styles.roleOption,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.roleOptionText}>{role.label}</Text>
                      </Pressable>
                    ))}
                    {targetRoles.length === 0 ? (
                      <Text style={styles.helperText}>Loading role options...</Text>
                    ) : null}
                    {hasReachedRoleSearchThreshold &&
                    targetRoles.length > 0 &&
                    filteredRoles.length === 0 ? (
                      <Text style={styles.helperText}>No matching roles found.</Text>
                    ) : null}
                    {customRoleCandidate ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={isAddingRole}
                        onPress={() => void onAddCustomRole()}
                        style={({ pressed }) => [
                          styles.roleOption,
                          styles.customRoleOption,
                          (pressed || isAddingRole) && styles.pressed,
                        ]}
                      >
                        <Text style={styles.customRoleOptionText}>
                          {isAddingRole
                            ? "Adding role..."
                            : `Add "${customRoleCandidate}" as custom role`}
                        </Text>
                      </Pressable>
                    ) : null}
                    {roleError ? <Text style={styles.saveMessageError}>{roleError}</Text> : null}
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Position Level</Text>
              <View style={styles.levelPills}>
                {positionLevelOptions.map((option) => {
                  const selected = option.value === positionLevel;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      key={option.value}
                      onPress={() => {
                        setPositionLevel(option.value);
                        resetSaveState();
                      }}
                      style={({ pressed }) => [
                        styles.levelPill,
                        selected && styles.levelPillSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.levelPillLabel,
                          selected && styles.levelPillLabelSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Degree</Text>
              <TextInput
                autoCapitalize="words"
                onChangeText={(value) => {
                  setDegree(value);
                  resetSaveState();
                }}
                placeholder="e.g. B.Tech Computer Science"
                placeholderTextColor={colors.outline}
                style={styles.input}
                value={degree}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Skills</Text>
              <View style={styles.skillsCloud}>
                {skills.map((skill) => (
                  <View key={skill} style={styles.skillChipWrap}>
                    <Tag label={skill} />
                    <Pressable
                      accessibilityLabel={`Remove ${skill}`}
                      accessibilityRole="button"
                      onPress={() => removeSkill(skill)}
                      style={({ pressed }) => [styles.skillRemove, pressed && styles.pressed]}
                    >
                      <Text style={styles.skillRemoveText}>x</Text>
                    </Pressable>
                  </View>
                ))}
                {skills.length === 0 ? (
                  <Text style={styles.helperText}>Add skills to improve match quality.</Text>
                ) : null}
              </View>
              <View style={styles.skillInputRow}>
                <TextInput
                  onChangeText={setSkillInput}
                  onSubmitEditing={addSkill}
                  placeholder="Add a skill"
                  placeholderTextColor={colors.outline}
                  style={[styles.input, styles.skillInput]}
                  value={skillInput}
                />
                <Button label="Add" onPress={addSkill} variant="ghost" />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Location Preference</Text>
              <View style={styles.locationPills}>
                {locationOptions.map((option) => {
                  const selected = option.value === locationPreference;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      key={option.value}
                      onPress={() => {
                        setLocationPreference(option.value);
                        resetSaveState();
                      }}
                      style={({ pressed }) => [
                        styles.locationPill,
                        selected && styles.locationPillSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.locationPillLabel,
                          selected && styles.locationPillLabelSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {locationPreference === "onsite" ? (
                <View style={styles.locationFields}>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>City</Text>
                    <TextInput
                      onChangeText={(value) => {
                        setLocationCity(value);
                        resetSaveState();
                      }}
                      placeholder="Enter city"
                      placeholderTextColor={colors.outline}
                      style={styles.input}
                      value={locationCity}
                    />
                  </View>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Country</Text>
                    <TextInput
                      autoCapitalize="words"
                      onChangeText={(value) => {
                        setLocationCountry(value);
                        resetSaveState();
                      }}
                      placeholder="Enter country"
                      placeholderTextColor={colors.outline}
                      style={styles.input}
                      value={locationCountry}
                    />
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Email Notifications</Text>
              <View style={styles.notificationRow}>
                <View style={styles.notificationCopy}>
                  <Text style={styles.notificationTitle}>Job alert emails</Text>
                  <Text style={styles.helperText}>
                    Receive relevant job-alert emails for high-match opportunities.
                  </Text>
                </View>
                <Switch
                  onValueChange={(value) => {
                    setEmailNotificationsEnabled(value);
                    resetSaveState();
                  }}
                  thumbColor={emailNotificationsEnabled ? colors.surfaceContainerLowest : undefined}
                  trackColor={{ false: "rgba(28,27,27,0.2)", true: colors.primary }}
                  value={emailNotificationsEnabled}
                />
              </View>
            </View>

            {saveState === "saved" ? (
              <Text style={[styles.saveMessage, styles.saveMessageSuccess]}>
                Profile saved.
              </Text>
            ) : null}
            {saveState === "error" ? (
              <Text style={[styles.saveMessage, styles.saveMessageError]}>
                Unable to save profile. Try again.
              </Text>
            ) : null}

            <Button
              disabled={isSaveDisabled}
              label={isSaving ? "Saving..." : "Save Profile"}
              onPress={onSave}
            />
            <Button
              disabled={isSigningOut}
              label={isSigningOut ? "Signing Out..." : "Sign Out"}
              onPress={onSignOut}
              variant="ghost"
            />
          </Card>

          <View style={styles.savedSection}>
            <Text style={styles.sectionTitle}>Saved Jobs</Text>
            {savedJobs.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No saved jobs yet</Text>
                <Text style={styles.emptyBody}>
                  Bookmark roles from job details to keep them in your profile.
                </Text>
              </View>
            ) : (
              <View style={styles.savedList}>
                {savedJobs.map((item) => (
                  <Pressable
                    accessibilityRole="button"
                    key={item._id}
                    onPress={() => router.push(`/job/${item.job._id}`)}
                    style={({ pressed }) => [styles.savedItemPressable, pressed && styles.pressed]}
                  >
                    <Card style={styles.savedItem}>
                      <Text style={styles.savedTitle}>{item.job.title}</Text>
                      <Text style={styles.savedMeta}>{item.company?.name ?? "Unknown Company"}</Text>
                      <Text style={styles.savedMeta}>{item.job.location}</Text>
                    </Card>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </GridSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  content: {
    alignSelf: "center",
    maxWidth: 1024,
    width: "100%",
    gap: 16,
    paddingHorizontal: 20,
  },
  heroCard: {
    gap: 10,
    maxWidth: 680,
  },
  kicker: {
    color: colors.secondary,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  heroTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 24,
    letterSpacing: 0.3,
    lineHeight: 28,
    textTransform: "uppercase",
  },
  heroBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  formCard: {
    gap: 18,
    maxWidth: 680,
  },
  nameRow: {
    flexDirection: "row",
    gap: 10,
  },
  nameField: {
    flex: 1,
  },
  formGroup: {
    gap: 10,
  },
  label: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  input: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.onSurface,
    fontFamily: fonts.body,
    fontSize: 14,
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  skillsCloud: {
    alignItems: "flex-start",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    minHeight: 34,
  },
  helperText: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
  },
  skillChipWrap: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  skillRemove: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerHigh,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.full,
    borderWidth: 1,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  skillRemoveText: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  skillInputRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  skillInput: {
    flex: 1,
  },
  roleSelectionRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
  },
  roleSelectedBadge: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  roleSelectedText: {
    color: colors.surfaceContainerLowest,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  rolePicker: {
    gap: 8,
  },
  roleOptions: {
    gap: 8,
  },
  roleOption: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  roleOptionText: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  customRoleOption: {
    borderColor: "rgba(210,64,49,0.35)",
  },
  customRoleOptionText: {
    color: colors.primary,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.2,
  },
  locationPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  locationFields: {
    gap: 10,
  },
  levelPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  levelPill: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  levelPillSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  levelPillLabel: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  levelPillLabelSelected: {
    color: colors.surfaceContainerLowest,
  },
  locationPill: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locationPillSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  locationPillLabel: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  locationPillLabelSelected: {
    color: colors.surfaceContainerLowest,
  },
  notificationRow: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  notificationCopy: {
    flex: 1,
    gap: 4,
    paddingRight: 12,
  },
  notificationTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.86,
  },
  saveMessage: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  saveMessageSuccess: {
    color: "#0f7a28",
  },
  saveMessageError: {
    color: colors.error,
  },
  savedSection: {
    gap: 12,
  },
  sectionTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 20,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  emptyCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
  },
  emptyTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
  emptyBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  savedList: {
    gap: 10,
  },
  savedItem: {
    gap: 4,
    padding: 14,
  },
  savedItemPressable: {
    borderRadius: radius.lg,
  },
  savedTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
  savedMeta: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
});
