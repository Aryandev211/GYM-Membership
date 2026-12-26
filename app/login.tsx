import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../src/auth";
import { GlassSurface } from "../src/components";
import { colors, commonStyles, radius } from "../src/theme";
import { isSupabaseConfigured, requireSupabase } from "../src/supabase";

export default function LoginScreen() {
  const router = useRouter();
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
            <View style={styles.brandMark}><Ionicons name="barbell" size={22} color={colors.background} /></View>
            <View style={styles.brandCopy}>
              <Text style={styles.brandName}>PULSE</Text>
              <Text style={styles.brandCaption}>CLUB MANAGEMENT</Text>
            </View>
            <View style={styles.securePill}>
              <Ionicons name="lock-closed" size={11} color={colors.accent} />
              <Text style={styles.secureText}>SECURE</Text>
            </View>
          </View>

          <View style={styles.intro}>
            <Text style={styles.eyebrow}>ADMIN WORKSPACE</Text>
            <Text style={styles.title}>Welcome{"\n"}back.</Text>
            <Text style={styles.subtitle}>Sign in to stay in sync with your club.</Text>
          </View>

          <GlassSurface style={styles.formCard}>
            <Text style={styles.formTitle}>Sign in to Pulse</Text>
            <Text style={styles.formSubtitle}>Use your gym administrator account.</Text>

            <View style={styles.form}>
              <Text style={styles.label}>EMAIL ADDRESS</Text>
              <View style={styles.inputShell}>
                <Ionicons name="mail-outline" size={18} color={colors.muted} />
                <TextInput
                  accessibilityLabel="Email"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  value={email}
                />
              </View>
              <Text style={styles.label}>PASSWORD</Text>
              <View style={styles.inputShell}>
                <Ionicons name="key-outline" size={18} color={colors.muted} />
                <TextInput
                  accessibilityLabel="Password"
                  autoCapitalize="none"
                  autoComplete="password"
                  onChangeText={setPassword}
                  onSubmitEditing={signIn}
                  placeholder="Your password"
                  placeholderTextColor={colors.muted}
                  returnKeyType="go"
                  secureTextEntry
                  style={styles.input}
                  value={password}
                />
              </View>
              {!isSupabaseConfigured ? (
                <Text style={styles.error}>
                  Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env, then restart Expo.
                </Text>
              ) : error || sessionError ? (
                <Text style={styles.error}>{error ?? sessionError}</Text>
              ) : session && !authLoading && !isAdmin ? (
                <Text style={styles.error}>This account is not authorized as a gym admin. Ask your project owner to grant gym-admin access.</Text>
              ) : null}
              <TouchableOpacity
                accessibilityRole="button"
                disabled={busy || !isSupabaseConfigured}
                onPress={signIn}
                style={[styles.button, (busy || !isSupabaseConfigured) && styles.buttonDisabled]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.background} />
                ) : (
                  <>
                    <Text style={styles.buttonText}>Continue</Text>
                    <Ionicons name="arrow-forward" size={17} color={colors.background} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </GlassSurface>

          <View style={styles.footer}>
            <Ionicons name="shield-checkmark-outline" size={15} color={colors.muted} />
            <Text style={styles.footerText}>Your club data is protected with secure admin access.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  keyboardArea: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 22, gap: 25, width: "100%", maxWidth: 520, alignSelf: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: { width: 46, height: 46, borderRadius: 17, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  brandCopy: { flex: 1, gap: 3 },
  brandName: { color: colors.text, fontSize: 14, fontWeight: "900", letterSpacing: 1.8 },
  brandCaption: { color: colors.muted, fontSize: 8, fontWeight: "700", letterSpacing: 0.9 },
  securePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.accentDark, borderColor: "rgba(202,250,114,0.16)", borderWidth: StyleSheet.hairlineWidth },
  secureText: { color: colors.accent, fontSize: 8, fontWeight: "800", letterSpacing: 0.7 },
  intro: { gap: 9 },
  eyebrow: { ...commonStyles.eyebrow, fontSize: 10 },
  title: { color: colors.text, fontSize: 48, lineHeight: 50, fontWeight: "800", letterSpacing: -2.3 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 1 },
  formCard: { padding: 20, borderRadius: 28, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, backgroundColor: colors.surface, gap: 6 },
  formTitle: { color: colors.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.5 },
  formSubtitle: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  form: { gap: 8, marginTop: 10 },
  label: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.9, marginTop: 5 },
  inputShell: { minHeight: 49, flexDirection: "row", alignItems: "center", gap: 11, borderRadius: radius.control, paddingHorizontal: 15, backgroundColor: "rgba(5,10,16,0.28)", borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  input: { flex: 1, height: 49, paddingVertical: 0, color: colors.text, fontSize: 14 },
  error: { color: colors.red, fontSize: 12, lineHeight: 18, marginTop: 6 },
  button: { minHeight: 50, flexDirection: "row", gap: 9, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginTop: 8 },
  buttonDisabled: { opacity: 0.55 },
  buttonText: { color: colors.background, fontWeight: "800", fontSize: 14 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  footerText: { color: colors.muted, fontSize: 10, lineHeight: 16, flexShrink: 1, textAlign: "center" },
});
