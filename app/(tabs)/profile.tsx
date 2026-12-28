import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Snackbar, Text, TextInput } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { PageHeader, Panel, useResponsiveLayout } from "../../src/components";
import { LiquidGlassButton, LiquidGlassSurface } from "../../src/liquid-glass";
import { MotionFadeSlide, motionDuration } from "../../src/motion";
import { createCommonStyles, Palette, radius, ThemeMode, withAlpha } from "../../src/theme";
import { requireSupabase } from "../../src/supabase";
import { useAppTheme } from "../../src/theme-context";

export default function ProfileScreen() {
  const { colors, mode } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isWide } = useResponsiveLayout();
  const { session } = useAuth();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const inputTheme = useMemo(
    () => ({ colors: { background: colors.surfaceContainerLowest } }),
    [colors.surfaceContainerLowest],
  );

  useEffect(() => {
    const user = session?.user;
    const userMetadata = user?.user_metadata;
    setName(
      (typeof userMetadata?.full_name === "string" && userMetadata.full_name) ||
      (typeof userMetadata?.name === "string" && userMetadata.name) ||
      "",
    );
    setUsername(
      (typeof userMetadata?.username === "string" && userMetadata.username) ||
      user?.email?.split("@")[0] ||
      "",
    );
    setPhone(
      (typeof userMetadata?.phone_number === "string" && userMetadata.phone_number) ||
      (typeof userMetadata?.phone === "string" && userMetadata.phone) ||
      "",
    );
    setEmail(user?.email ?? "");
  }, [session?.user]);

  const saveProfile = async () => {
    setError(null);
    setNotice(null);
    if (!name.trim() || !username.trim()) {
      setError("Enter your name and username.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    setSaving(true);
    try {
      const emailChanged = email.trim().toLowerCase() !== session?.user.email?.toLowerCase();
      const { error: updateError } = await requireSupabase().auth.updateUser({
        email: emailChanged ? email.trim() : undefined,
        data: {
          full_name: name.trim(),
          name: name.trim(),
          username: username.trim(),
          phone_number: phone.trim(),
        },
      });
      if (updateError) throw updateError;
      setNotice(
        emailChanged
          ? "Profile saved. Check your inbox to confirm the email change."
          : "Profile saved.",
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[commonStyles.page, isWide && commonStyles.pageWide]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          eyebrow="Account"
          title="Manage profile"
          subtitle="Update the details associated with your gym admin account."
        />

        <MotionFadeSlide delay={40} duration={motionDuration.medium2} offset={10}>
          <Panel style={styles.form}>
            <LiquidGlassSurface
              effect="clear"
              borderRadius={radius.medium}
              tintColor={withAlpha(colors.primary, mode === "dark" ? 0.18 : 0.08)}
              style={[styles.roleBanner, { borderColor: withAlpha(colors.primary, 0.24) }]}
            >
              <View style={styles.roleIcon}>
                <MaterialCommunityIcons
                  name="shield-account-outline"
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={styles.roleCopy}>
                <Text variant="titleSmall" style={styles.roleTitle}>
                  Gym Administrator
                </Text>
                <Text variant="bodySmall" style={styles.roleSubtitle}>
                  {session?.user.email ?? "Owner account"}
                </Text>
              </View>
            </LiquidGlassSurface>

            <TextInput
              label="Name"
              value={name}
              onChangeText={setName}
              mode="outlined"
              theme={inputTheme}
              autoCapitalize="words"
              left={<TextInput.Icon icon="account-outline" />}
              style={styles.input}
              outlineStyle={styles.inputOutline}
            />
            <TextInput
              label="Username"
              value={username}
              onChangeText={setUsername}
              mode="outlined"
              theme={inputTheme}
              autoCapitalize="none"
              autoCorrect={false}
              left={<TextInput.Icon icon="at" />}
              style={styles.input}
              outlineStyle={styles.inputOutline}
            />
            <TextInput
              label="Phone number"
              value={phone}
              onChangeText={setPhone}
              mode="outlined"
              theme={inputTheme}
              keyboardType="phone-pad"
              left={<TextInput.Icon icon="phone-outline" />}
              style={styles.input}
              outlineStyle={styles.inputOutline}
            />
            <TextInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              mode="outlined"
              theme={inputTheme}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              left={<TextInput.Icon icon="email-outline" />}
              style={styles.input}
              outlineStyle={styles.inputOutline}
            />
            <TextInput
              label="Member type"
              value="Gym Administrator"
              mode="outlined"
              theme={inputTheme}
              editable={false}
              left={<TextInput.Icon icon="shield-account-outline" />}
              style={styles.input}
              outlineStyle={styles.inputOutline}
            />
            <Text variant="bodySmall" style={styles.helper}>
              Your account type is assigned by your gym administrator and cannot be changed here.
            </Text>
            {error ? (
              <LiquidGlassSurface
                effect="clear"
                borderRadius={radius.small}
                tintColor={withAlpha(colors.error, mode === "dark" ? 0.22 : 0.12)}
                style={[styles.errorBanner, { borderColor: withAlpha(colors.error, 0.35) }]}
              >
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.error}
                />
                <Text variant="bodySmall" style={styles.error}>
                  {error}
                </Text>
              </LiquidGlassSurface>
            ) : null}
            <View style={styles.saveRow}>
              <LiquidGlassButton
                variant="primary"
                icon="content-save-outline"
                onPress={() => void saveProfile()}
                loading={saving}
                disabled={saving}
              >
                Save changes
              </LiquidGlassButton>
            </View>
          </Panel>
        </MotionFadeSlide>
      </ScrollView>
      <Snackbar visible={Boolean(notice)} onDismiss={() => setNotice(null)} duration={3500}>
        {notice}
      </Snackbar>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette, mode: ThemeMode) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "transparent",
    },
    form: {
      gap: 16,
      padding: 20,
      borderRadius: radius.card,
    },
    roleBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
    },
    roleIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: withAlpha(palette.primary, mode === "dark" ? 0.22 : 0.12),
      alignItems: "center",
      justifyContent: "center",
    },
    roleCopy: {
      flex: 1,
      gap: 1,
    },
    roleTitle: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    roleSubtitle: {
      color: palette.onSurfaceVariant,
    },
    input: {
      backgroundColor: palette.surfaceContainerLowest,
    },
    inputOutline: {
      borderRadius: radius.control,
    },
    helper: {
      color: palette.onSurfaceVariant,
    },
    errorBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 10,
    },
    error: {
      flex: 1,
      color: palette.error,
    },
    saveRow: {
      alignItems: "flex-start",
    },
  });
