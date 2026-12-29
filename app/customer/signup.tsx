import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, TextInput } from "react-native-paper";
import { BrandMark, Panel } from "../../src/components";
import { beginGoogleSignIn, customerAuthRedirectUrl } from "../../src/customer-auth";
import { LiquidGlassButton } from "../../src/liquid-glass";
import { isSupabaseConfigured, requireSupabase } from "../../src/supabase";
import { createCommonStyles, Palette, radius } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerSignupScreen() {
  const router = useRouter();
  const { planTermId } = useLocalSearchParams<{ planTermId?: string }>();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signUp = async () => {
    setError(null);
    if (!name.trim() || !email.trim() || !phone.trim() || password.length < 8) {
      setError("Enter your name, email, phone number, and a password of at least 8 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!/^\+[1-9]\d{7,14}$/.test(phone.trim())) {
      setError("Enter your phone number in international format, for example +919876543210.");
      return;
    }

    setBusy(true);
    try {
      const { data, error: signUpError } = await requireSupabase().auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: customerAuthRedirectUrl(),
          data: {
            full_name: name.trim(),
            username: username.trim() || undefined,
            phone_number: phone.trim(),
            selected_plan_term_id: planTermId || undefined,
          },
        },
      });
      if (signUpError) throw signUpError;
      if (data.session) {
        router.replace("/customer/verify");
      } else {
        router.replace({
          pathname: "/customer/login",
          params: { checkEmail: "1" },
        });
      }
    } catch (signUpError) {
      setError(signUpError instanceof Error ? signUpError.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  };

  const signUpWithGoogle = async () => {
    setError(null);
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
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[commonStyles.page, styles.content]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <BrandMark size={42} />
            <Text variant="titleLarge" style={styles.brandText}>Pulse Club</Text>
          </View>
          <Panel style={styles.card}>
            <Text variant="headlineMedium" style={styles.title}>Create your member account</Text>
            <Text variant="bodyMedium" style={styles.subtitle}>
              Verify your email and phone to access memberships and the member community.
            </Text>

            <TextInput
              label="Full name"
              value={name}
              onChangeText={setName}
              mode="outlined"
              autoCapitalize="words"
              left={<TextInput.Icon icon="account-outline" />}
              style={styles.input}
            />
            <TextInput
              label="Username (optional)"
              value={username}
              onChangeText={setUsername}
              mode="outlined"
              autoCapitalize="none"
              autoCorrect={false}
              left={<TextInput.Icon icon="at" />}
              style={styles.input}
            />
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
            <TextInput
              label="Phone number"
              value={phone}
              onChangeText={setPhone}
              mode="outlined"
              autoCapitalize="none"
              keyboardType="phone-pad"
              placeholder="+919876543210"
              left={<TextInput.Icon icon="phone-outline" />}
              style={styles.input}
            />
            <TextInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              mode="outlined"
              autoCapitalize="none"
              secureTextEntry
              left={<TextInput.Icon icon="lock-outline" />}
              style={styles.input}
            />

            {error ? <Text variant="bodySmall" style={styles.error}>{error}</Text> : null}
            {!isSupabaseConfigured ? (
              <Text variant="bodySmall" style={styles.error}>
                Supabase is not configured. Add the public Supabase URL and key before signup.
              </Text>
            ) : null}
            {planTermId ? (
              <View style={styles.selectionNote}>
                <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.primary} />
                <Text variant="bodySmall" style={styles.noteText}>
                  Your selected membership will be ready after verification.
                </Text>
              </View>
            ) : null}
            <LiquidGlassButton
              variant="primary"
              fullWidth
              loading={busy}
              disabled={busy || !isSupabaseConfigured}
              onPress={() => void signUp()}
            >
              Create account
            </LiquidGlassButton>
            <LiquidGlassButton
              variant="tinted"
              fullWidth
              disabled={busy || !isSupabaseConfigured}
              onPress={() => void signUpWithGoogle()}
            >
              Continue with Google
            </LiquidGlassButton>
            <View style={styles.footer}>
              <Text variant="bodyMedium" style={styles.subtitle}>Already a member?</Text>
              <LiquidGlassButton
                variant="ghost"
                onPress={() => router.push("/customer/login")}
              >
                Sign in
              </LiquidGlassButton>
            </View>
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
  card: { width: "100%", maxWidth: 520, padding: 24, gap: 14 },
  title: { color: palette.onSurface, fontWeight: "700" },
  subtitle: { color: palette.onSurfaceVariant, lineHeight: 22 },
  input: { backgroundColor: palette.surfaceContainerLowest },
  error: { color: palette.error },
  selectionNote: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    padding: 10,
    backgroundColor: palette.surfaceContainer,
    borderRadius: radius.small,
  },
  noteText: { color: palette.onSurfaceVariant, flex: 1 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
});
