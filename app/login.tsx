import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Button,
  IconButton,
  Surface,
  Text,
  TextInput,
} from "react-native-paper";
import { useAuth } from "../src/auth";
import { BrandMark, useResponsiveLayout } from "../src/components";
import { MotionFadeSlide, motionDuration } from "../src/motion";
import { isSupabaseConfigured, requireSupabase } from "../src/supabase";
import { m3Elevation, Palette, radius, ThemeMode } from "../src/theme";
import { useAppTheme } from "../src/theme-context";

const highlights = [
  { icon: "account-group-outline" as const, text: "Manage member directory and billing status" },
  { icon: "qrcode-scan" as const, text: "Record daily check-ins and track attendance" },
  { icon: "layers-outline" as const, text: "Monitor membership tiers and live enrollment" },
];

export default function LoginScreen() {
  const router = useRouter();
  const { colors, mode, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const { isDesktop } = useResponsiveLayout();
  const { error: sessionError, isAdmin, loading: authLoading, session } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session && isAdmin && !authLoading) router.replace("/(tabs)");
  }, [authLoading, isAdmin, router, session]);

  const signIn = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email address and password.");
      return;
    }

    setBusy(true);
    try {
      const { error: authError } = await requireSupabase().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  const activeError = !isSupabaseConfigured
    ? "Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env, then restart Expo."
    : error ?? sessionError ?? (session && !authLoading && !isAdmin
      ? "This account is not authorized as a gym admin. Ask your project owner to grant gym-admin access."
      : null);

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <View style={styles.topBarBrand}>
          <BrandMark size={32} />
          <Text variant="titleMedium" style={styles.topBarTitle}>
            Pulse Club
          </Text>
        </View>
        <IconButton
          icon={mode === "dark" ? "white-balance-sunny" : "weather-night"}
          size={22}
          iconColor={colors.onSurfaceVariant}
          accessibilityRole="button"
          accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} theme`}
          onPress={toggleTheme}
        />
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollContentDesktop]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.layout, isDesktop && styles.layoutDesktop]}>
            {isDesktop ? (
              <MotionFadeSlide delay={40} duration={motionDuration.medium3} offset={14} style={{ flex: 1.05 }}>
              <Surface elevation={0} style={styles.showcaseCard}>
                <View style={styles.showcaseBadge}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={16}
                    color={colors.onPrimaryContainer}
                  />
                  <Text variant="labelSmall" style={styles.showcaseBadgeText}>
                    ADMIN WORKSPACE
                  </Text>
                </View>

                <Text variant="displaySmall" style={styles.showcaseTitle}>
                  Run your club with clarity.
                </Text>
                <Text variant="bodyLarge" style={styles.showcaseSubtitle}>
                  One workspace for members, daily attendance, and membership tiers — synced live with your club database.
                </Text>

                <View style={styles.highlightList}>
                  {highlights.map((item) => (
                    <View key={item.text} style={styles.highlightRow}>
                      <View style={styles.highlightIcon}>
                        <MaterialCommunityIcons
                          name={item.icon}
                          size={18}
                          color={colors.primary}
                        />
                      </View>
                      <Text variant="bodyMedium" style={styles.highlightText}>
                        {item.text}
                      </Text>
                    </View>
                  ))}
                </View>
              </Surface>
              </MotionFadeSlide>
            ) : null}

            <MotionFadeSlide delay={isDesktop ? 110 : 40} duration={motionDuration.medium3} offset={14} style={isDesktop ? { flex: 1 } : undefined}>
            <Surface elevation={0} style={[styles.formCard, isDesktop && styles.formCardDesktop]}>
              {!isDesktop ? (
                <View style={styles.mobileIntro}>
                  <View style={styles.showcaseBadge}>
                    <MaterialCommunityIcons
                      name="lock-outline"
                      size={14}
                      color={colors.onPrimaryContainer}
                    />
                    <Text variant="labelSmall" style={styles.showcaseBadgeText}>
                      SECURE ADMIN ACCESS
                    </Text>
                  </View>
                </View>
              ) : null}

              <Text variant="headlineMedium" style={styles.formTitle}>
                Sign in
              </Text>
              <Text variant="bodyMedium" style={styles.formSubtitle}>
                Use your Pulse Club administrator account to continue.
              </Text>

              <View style={styles.form}>
                <TextInput
                  label="Email address"
                  mode="outlined"
                  accessibilityLabel="Email"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  left={<TextInput.Icon icon="email-outline" />}
                  onChangeText={setEmail}
                  value={email}
                  outlineStyle={styles.inputOutline}
                />
                <TextInput
                  label="Password"
                  mode="outlined"
                  accessibilityLabel="Password"
                  autoCapitalize="none"
                  autoComplete="password"
                  left={<TextInput.Icon icon="lock-outline" />}
                  right={
                    <TextInput.Icon
                      icon={showPassword ? "eye-off-outline" : "eye-outline"}
                      onPress={() => setShowPassword((current) => !current)}
                    />
                  }
                  onChangeText={setPassword}
                  onSubmitEditing={signIn}
                  returnKeyType="go"
                  secureTextEntry={!showPassword}
                  value={password}
                  outlineStyle={styles.inputOutline}
                />

                {activeError ? (
                  <View style={styles.errorBanner}>
                    <MaterialCommunityIcons
                      name="alert-circle-outline"
                      size={18}
                      color={colors.onErrorContainer}
                    />
                    <Text variant="bodySmall" style={styles.errorText}>
                      {activeError}
                    </Text>
                  </View>
                ) : null}

                <Button
                  mode="contained"
                  icon="arrow-right"
                  contentStyle={styles.submitContent}
                  style={styles.submitButton}
                  loading={busy}
                  disabled={busy || !isSupabaseConfigured}
                  onPress={signIn}
                >
                  Continue to workspace
                </Button>
              </View>

              <View style={styles.footer}>
                <MaterialCommunityIcons
                  name="shield-check-outline"
                  size={16}
                  color={colors.onSurfaceVariant}
                />
                <Text variant="bodySmall" style={styles.footerText}>
                  Protected by Supabase Authentication and role-based admin access.
                </Text>
              </View>
            </Surface>
            </MotionFadeSlide>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette, mode: ThemeMode) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.background,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 4,
    },
    topBarBrand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    topBarTitle: {
      color: palette.onSurface,
      fontFamily: "Roboto_500Medium",
    },
    keyboardArea: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: 20,
      paddingVertical: 24,
    },
    scrollContentDesktop: {
      paddingHorizontal: 40,
      paddingVertical: 32,
    },
    layout: {
      width: "100%",
      maxWidth: 460,
      alignSelf: "center",
      gap: 20,
    },
    layoutDesktop: {
      maxWidth: 960,
      flexDirection: "row",
      alignItems: "stretch",
      gap: 24,
    },
    showcaseCard: {
      flex: 1.05,
      backgroundColor: palette.primaryContainer,
      borderRadius: radius.large,
      padding: 36,
      justifyContent: "center",
      gap: 18,
    },
    showcaseBadge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: palette.surfaceContainerLowest,
    },
    showcaseBadgeText: {
      color: palette.onPrimaryContainer,
      letterSpacing: 0.6,
    },
    showcaseTitle: {
      color: palette.onPrimaryContainer,
      fontFamily: "Roboto_400Regular",
    },
    showcaseSubtitle: {
      color: palette.onPrimaryContainer,
      opacity: 0.85,
      lineHeight: 24,
    },
    highlightList: {
      gap: 14,
      marginTop: 12,
    },
    highlightRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    highlightIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: palette.surfaceContainerLowest,
      alignItems: "center",
      justifyContent: "center",
    },
    highlightText: {
      flex: 1,
      color: palette.onPrimaryContainer,
    },
    formCard: {
      backgroundColor: palette.surfaceContainerLowest,
      borderRadius: radius.large,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.outlineVariant,
      padding: 28,
      gap: 8,
      ...m3Elevation(mode, 2),
    },
    formCardDesktop: {
      flex: 1,
      padding: 36,
      justifyContent: "center",
    },
    mobileIntro: {
      marginBottom: 8,
    },
    formTitle: {
      color: palette.onSurface,
      fontFamily: "Roboto_400Regular",
    },
    formSubtitle: {
      color: palette.onSurfaceVariant,
      marginBottom: 12,
    },
    form: {
      gap: 14,
    },
    inputOutline: {
      borderRadius: radius.control,
    },
    errorBanner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      padding: 12,
      borderRadius: radius.control,
      backgroundColor: palette.errorContainer,
    },
    errorText: {
      flex: 1,
      color: palette.onErrorContainer,
      lineHeight: 18,
    },
    submitButton: {
      marginTop: 6,
      borderRadius: radius.pill,
    },
    submitContent: {
      height: 48,
      flexDirection: "row-reverse",
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 18,
      paddingTop: 16,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.outlineVariant,
    },
    footerText: {
      flex: 1,
      color: palette.onSurfaceVariant,
      lineHeight: 17,
    },
  });
