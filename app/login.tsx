import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, IconButton as PaperIconButton, Text, TextInput } from "react-native-paper";
import { useAuth } from "../src/auth";
import { Panel } from "../src/components";
import { Palette, radius } from "../src/theme";
import { useAppTheme } from "../src/theme-context";
import { isSupabaseConfigured, requireSupabase } from "../src/supabase";

export default function LoginScreen() {
  const router = useRouter();
  const { colors, mode, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { error: sessionError, isAdmin, loading: authLoading, session } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session && isAdmin && !authLoading) router.replace("/(tabs)");
  }, [authLoading, isAdmin, router, session]);

  const signIn = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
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

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.keyboardArea} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandRow}>
            <View style={styles.brandMark}><MaterialCommunityIcons name="dumbbell" size={22} color={colors.onPrimary} /></View>
            <View style={styles.brandCopy}>
              <Text style={styles.brandName}>PULSE</Text>
              <Text style={styles.brandCaption}>CLUB MANAGEMENT</Text>
            </View>
            <View style={styles.securePill}>
              <MaterialCommunityIcons name="lock" size={12} color={colors.onPrimaryContainer} />
              <Text style={styles.secureText}>SECURE</Text>
            </View>
            <PaperIconButton
              icon={mode === "dark" ? "white-balance-sunny" : "weather-night"}
              size={20}
              accessibilityRole="button"
              accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} theme`}
              onPress={toggleTheme}
              style={styles.themeButton}
            />
          </View>

          <View style={styles.intro}>
            <Text style={styles.eyebrow}>ADMIN WORKSPACE</Text>
            <Text style={styles.title}>Welcome{"\n"}back.</Text>
            <Text style={styles.subtitle}>Sign in to stay in sync with your club.</Text>
          </View>

          <Panel style={styles.formCard}>
            <Text style={styles.formTitle}>Sign in to Pulse</Text>
            <Text style={styles.formSubtitle}>Use your gym administrator account.</Text>

            <View style={styles.form}>
              <TextInput
                label="Email address"
                mode="outlined"
                accessibilityLabel="Email"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                onChangeText={setEmail}
                value={email}
              />
              <TextInput
                label="Password"
                mode="outlined"
                accessibilityLabel="Password"
                autoCapitalize="none"
                autoComplete="password"
                onChangeText={setPassword}
                onSubmitEditing={signIn}
                returnKeyType="go"
                secureTextEntry
                value={password}
              />
              {!isSupabaseConfigured ? (
                <Text style={styles.error}>
                  Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env, then restart Expo.
                </Text>
              ) : error || sessionError ? (
                <Text style={styles.error}>{error ?? sessionError}</Text>
              ) : session && !authLoading && !isAdmin ? (
                <Text style={styles.error}>This account is not authorized as a gym admin. Ask your project owner to grant gym-admin access.</Text>
              ) : null}
              <Button
                mode="contained"
                icon="arrow-right"
                loading={busy}
                disabled={busy || !isSupabaseConfigured}
                onPress={signIn}
              >
                Continue
              </Button>
            </View>
          </Panel>

          <View style={styles.footer}>
            <MaterialCommunityIcons name="shield-check-outline" size={16} color={colors.muted} />
            <Text style={styles.footerText}>Your club data is protected with secure admin access.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  keyboardArea: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 22, gap: 25, width: "100%", maxWidth: 520, alignSelf: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: { width: 48, height: 48, borderRadius: radius.medium, backgroundColor: palette.primary, alignItems: "center", justifyContent: "center" },
  brandCopy: { flex: 1, gap: 3 },
  brandName: { color: palette.text, fontSize: 14, fontWeight: "700", letterSpacing: 1.2 },
  brandCaption: { color: palette.muted, fontSize: 8, fontWeight: "600", letterSpacing: 0.7 },
  securePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: palette.primaryContainer, borderColor: palette.outlineVariant, borderWidth: StyleSheet.hairlineWidth },
  secureText: { color: palette.onPrimaryContainer, fontSize: 8, fontWeight: "600", letterSpacing: 0.5 },
  themeButton: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: palette.surfaceContainer, alignItems: "center", justifyContent: "center", margin: 0 },
  intro: { gap: 9 },
  eyebrow: { color: palette.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 },
  title: { color: palette.text, fontSize: 42, lineHeight: 48, fontWeight: "500", letterSpacing: -1.3 },
  subtitle: { color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: 1 },
  formCard: { padding: 20, borderRadius: 28, backgroundColor: palette.surfaceContainerLow, gap: 6 },
  formTitle: { color: palette.text, fontSize: 20, fontWeight: "500" },
  formSubtitle: { color: palette.muted, fontSize: 12, lineHeight: 18 },
  form: { gap: 8, marginTop: 10 },
  error: { color: palette.error, fontSize: 12, lineHeight: 18, marginTop: 6 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  footerText: { color: palette.muted, fontSize: 10, lineHeight: 16, flexShrink: 1, textAlign: "center" },
});
