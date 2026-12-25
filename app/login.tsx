import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../src/auth";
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
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.brandMark}><Ionicons name="barbell" size={23} color={colors.background} /></View>
        <Text style={styles.eyebrow}>PULSE CLUB MANAGEMENT</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to manage your gym.</Text>

        <View style={styles.form}>
          <Text style={styles.label}>EMAIL</Text>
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
          <Text style={styles.label}>PASSWORD</Text>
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
          {!isSupabaseConfigured ? (
            <Text style={styles.error}>Add the Supabase URL and publishable key to .env, then restart Expo.</Text>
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
            {busy ? <ActivityIndicator color={colors.background} /> : <Text style={styles.buttonText}>Sign in</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, justifyContent: "center" },
  content: { paddingHorizontal: 25, gap: 12 },
  brandMark: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  eyebrow: { ...commonStyles.eyebrow, fontSize: 10 },
  title: { color: colors.text, fontSize: 31, fontWeight: "800", letterSpacing: -1 },
  subtitle: { color: colors.muted, fontSize: 14 },
  form: { gap: 10, marginTop: 25 },
  label: { color: colors.muted, fontSize: 10, fontWeight: "800", letterSpacing: 0.8, marginTop: 8 },
  input: { height: 53, borderRadius: radius.control, paddingHorizontal: 15, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 14 },
  error: { color: colors.red, fontSize: 12, lineHeight: 18, marginTop: 6 },
  button: { minHeight: 52, borderRadius: radius.control, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginTop: 8 },
  buttonDisabled: { opacity: 0.55 },
  buttonText: { color: colors.background, fontWeight: "800", fontSize: 14 },
});
