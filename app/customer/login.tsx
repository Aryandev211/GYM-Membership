import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, TextInput } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { BrandMark, Panel } from "../../src/components";
import { beginGoogleSignIn, customerAuthRedirectUrl } from "../../src/customer-auth";
import { LiquidGlassButton } from "../../src/liquid-glass";
import { isSupabaseConfigured, requireSupabase } from "../../src/supabase";
import { createCommonStyles, Palette } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerLoginScreen() {
  const router = useRouter();
  const { checkEmail } = useLocalSearchParams<{ checkEmail?: string }>();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { session, isAdmin, loading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !session) return;
    router.replace(
      isAdmin
        ? "/(tabs)"
        : session.user.phone_confirmed_at
          ? "/customer/portal"
          : "/customer/verify",
    );
  }, [authLoading, isAdmin, router, session]);

  const signIn = async () => {
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      const { error: signInError } = await requireSupabase().auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInError) throw signInError;
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };

  const resendConfirmation = async () => {
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError("Enter the email address you used to create your account.");
      return;
    }
    setBusy(true);
    try {
      const { error: resendError } = await requireSupabase().auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: customerAuthRedirectUrl() },
      });
      if (resendError) throw resendError;
      setNotice("If the account is awaiting confirmation, a new link has been sent. Check your spam folder too.");
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "Could not resend the confirmation email.");
    } finally {
      setBusy(false);
    }
  };

  const signInWithGoogle = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await beginGoogleSignIn();
      if (result) {
        router.replace(result.phoneVerified ? "/customer/portal" : "/customer/verify");
      }
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "Could not start Google sign-in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={[commonStyles.page, styles.content]} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <BrandMark size={42} />
            <Text variant="titleLarge" style={styles.brandText}>Pulse Club</Text>
          </View>
          <Panel style={styles.card}>
            <Text variant="headlineMedium" style={styles.title}>Member sign in</Text>
            <Text variant="bodyMedium" style={styles.subtitle}>
              Sign in to manage your membership and connect with the community.
            </Text>
            {checkEmail ? (
              <Text variant="bodySmall" style={styles.notice}>
                Check your email for a confirmation link, then return here to sign in.
              </Text>
            ) : null}
            <TextInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              mode="outlined"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              left={<TextInput.Icon icon="email-outline" />}
              style={styles.input}
            />
            {checkEmail ? (
              <LiquidGlassButton
                variant="ghost"
                disabled={busy || !isSupabaseConfigured}
                onPress={() => void resendConfirmation()}
              >
                Resend confirmation email
              </LiquidGlassButton>
            ) : null}
            <TextInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={signIn}
              mode="outlined"
              autoCapitalize="none"
              secureTextEntry
              left={<TextInput.Icon icon="lock-outline" />}
              style={styles.input}
            />
            {notice ? <Text variant="bodySmall" style={styles.notice}>{notice}</Text> : null}
            {error ? <Text variant="bodySmall" style={styles.error}>{error}</Text> : null}
            <LiquidGlassButton
              variant="primary"
              fullWidth
              loading={busy}
              disabled={busy || !isSupabaseConfigured}
              onPress={() => void signIn()}
            >
              Sign in
            </LiquidGlassButton>
            <LiquidGlassButton
              variant="tinted"
              fullWidth
              disabled={busy || !isSupabaseConfigured}
              onPress={() => void signInWithGoogle()}
            >
              Continue with Google
            </LiquidGlassButton>
            <View style={styles.footer}>
              <Text variant="bodyMedium" style={styles.subtitle}>New to Pulse Club?</Text>
              <LiquidGlassButton variant="ghost" onPress={() => router.push("/customer/signup")}>
                Create account
              </LiquidGlassButton>
            </View>
            <LiquidGlassButton variant="ghost" onPress={() => router.replace("/customer")}>
              Browse memberships
            </LiquidGlassButton>
          </Panel>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  keyboard: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", alignItems: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  brandText: { color: palette.onSurface, fontWeight: "700" },
  card: { width: "100%", maxWidth: 480, padding: 24, gap: 14 },
  title: { color: palette.onSurface, fontWeight: "700" },
  subtitle: { color: palette.onSurfaceVariant, lineHeight: 22 },
  notice: { color: palette.primary, backgroundColor: palette.surfaceContainer, padding: 12, borderRadius: 10 },
  input: { backgroundColor: palette.surfaceContainerLowest },
  error: { color: palette.error },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4 },
});
