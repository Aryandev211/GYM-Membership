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
  Text,
  TextInput,
} from "react-native-paper";
import { useAuth } from "../src/auth";
import { BrandMark, useResponsiveLayout } from "../src/components";
import {
  LiquidGlassButton,
  LiquidGlassCanvas,
  LiquidGlassIconButton,
  LiquidGlassSurface,
} from "../src/liquid-glass";
import { MotionFadeSlide, motionDuration } from "../src/motion";
import { isSupabaseConfigured, requireSupabase } from "../src/supabase";
import { fontFamilies, Palette, radius, ThemeMode, withAlpha } from "../src/theme";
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

  const inputTheme = useMemo(
    () => ({ colors: { background: colors.surfaceContainerLowest } }),
    [colors.surfaceContainerLowest],
  );

  return (
    <LiquidGlassCanvas>
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.topBar}>
          <View style={styles.topBarBrandPill}>
            <BrandMark size={30} />
            <Text variant="titleMedium" style={styles.topBarTitle}>
              Pulse Club
            </Text>
          </View>
          <LiquidGlassIconButton
            icon={mode === "dark" ? "white-balance-sunny" : "weather-night"}
            size={40}
            iconSize={20}
            color={colors.onSurface}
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
                  <View
                    style={[
                      styles.showcaseCard,
                      {
                        backgroundColor: colors.surfaceContainerHigh,
                        borderColor: withAlpha(colors.onSurface, 0.1),
                      },
                    ]}
                  >
                    <View style={styles.showcaseBadge}>
                      <MaterialCommunityIcons
                        name="shield-check-outline"
                        size={16}
                        color={colors.onSurfaceVariant}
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
                              color={colors.onSurfaceVariant}
                            />
                          </View>
                          <Text variant="bodyMedium" style={styles.highlightText}>
                            {item.text}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </MotionFadeSlide>
              ) : null}

              <MotionFadeSlide
                delay={isDesktop ? 110 : 40}
                duration={motionDuration.medium3}
                offset={14}
                style={isDesktop ? { flex: 1 } : undefined}
              >
                <View style={[styles.formCard, isDesktop && styles.formCardDesktop]}>
                  {!isDesktop ? (
                    <View style={styles.mobileIntro}>
                      <View style={styles.showcaseBadge}>
                        <MaterialCommunityIcons
                          name="lock-outline"
                          size={14}
                          color={colors.onSurfaceVariant}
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
                      theme={inputTheme}
                      accessibilityLabel="Email"
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      left={<TextInput.Icon icon="email-outline" />}
                      onChangeText={setEmail}
                      value={email}
                      style={styles.input}
                      outlineStyle={styles.inputOutline}
                    />
                    <TextInput
                      label="Password"
                      mode="outlined"
                      theme={inputTheme}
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
                      style={styles.input}
                      outlineStyle={styles.inputOutline}
                    />

                    {activeError ? (
                      <LiquidGlassSurface
                        effect="clear"
                        borderRadius={radius.control}
                        tintColor={withAlpha(colors.error, mode === "dark" ? 0.22 : 0.12)}
                        style={[
                          styles.errorBanner,
                          { borderColor: withAlpha(colors.error, 0.35) },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name="alert-circle-outline"
                          size={18}
                          color={colors.error}
                        />
                        <Text variant="bodySmall" style={styles.errorText}>
                          {activeError}
                        </Text>
                      </LiquidGlassSurface>
                    ) : null}

                    <View style={styles.submitWrap}>
                      <LiquidGlassButton
                        variant="primary"
                        size="large"
                        trailingIcon="arrow-right"
                        fullWidth
                        loading={busy}
                        disabled={busy || !isSupabaseConfigured}
                        onPress={signIn}
                      >
                        Continue to workspace
                      </LiquidGlassButton>
                    </View>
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
                </View>
              </MotionFadeSlide>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LiquidGlassCanvas>
  );
}

const createStyles = (palette: Palette, mode: ThemeMode) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "transparent",
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 4,
    },
    topBarBrandPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    topBarTitle: {
      color: palette.onSurface,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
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
      padding: 36,
      justifyContent: "center",
      gap: 18,
      borderRadius: radius.large,
      borderWidth: StyleSheet.hairlineWidth,
    },
    showcaseBadge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: palette.surfaceContainer,
      borderRadius: radius.small,
    },
    showcaseBadgeText: {
      color: palette.onSurfaceVariant,
      fontWeight: "500",
    },
    showcaseTitle: {
      color: palette.onSurface,
      fontFamily: fontFamilies.medium,
      fontWeight: "500",
    },
    showcaseSubtitle: {
      color: palette.onSurfaceVariant,
      lineHeight: 24,
    },
    highlightList: {
      gap: 10,
      marginTop: 10,
    },
    highlightRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 10,
    },
    highlightIcon: {
      width: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    highlightText: {
      flex: 1,
      color: palette.onSurface,
    },
    formCard: {
      padding: 28,
      gap: 8,
      backgroundColor: palette.surfaceContainerHigh,
      borderRadius: radius.large,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: withAlpha(palette.onSurface, 0.1),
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
      fontFamily: fontFamilies.bold,
      fontWeight: "700",
    },
    formSubtitle: {
      color: palette.onSurfaceVariant,
      marginBottom: 12,
    },
    form: {
      gap: 14,
    },
    input: {
      backgroundColor: palette.surfaceContainerLowest,
    },
    inputOutline: {
      borderRadius: radius.control,
    },
    errorBanner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      padding: 12,
    },
    errorText: {
      flex: 1,
      color: palette.error,
      lineHeight: 18,
    },
    submitWrap: {
      marginTop: 6,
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
