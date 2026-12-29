import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, TextInput } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { BrandMark, Panel } from "../../src/components";
import { customerAuthRedirectUrl } from "../../src/customer-auth";
import { LiquidGlassButton } from "../../src/liquid-glass";
import { isSupabaseConfigured, requireSupabase } from "../../src/supabase";
import { createCommonStyles, Palette } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerVerificationScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { session } = useAuth();
  const initialPhone =
    session?.user.phone ??
    (typeof session?.user.user_metadata?.phone_number === "string"
      ? session.user.user_metadata.phone_number
      : "");
  const [phone, setPhone] = useState(initialPhone);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const user = session?.user;
  const emailVerified = Boolean(user?.email_confirmed_at);
  const phoneVerified = Boolean(user?.phone_confirmed_at);

  useEffect(() => {
    const savedPhone = session?.user.user_metadata?.phone_number;
    if (typeof savedPhone === "string") setPhone(savedPhone);
  }, [session?.user.id, session?.user.user_metadata?.phone_number]);

  useEffect(() => {
    if (phoneVerified) router.replace("/customer/portal");
  }, [phoneVerified, router]);

  const sendCode = async () => {
    setError(null);
    setNotice(null);
    if (!emailVerified) {
      setError("Verify your email from the confirmation link before verifying your phone.");
      return;
    }
    if (!/^\+[1-9]\d{7,14}$/.test(phone.trim())) {
      setError("Enter your phone number in international format, for example +919876543210.");
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await requireSupabase().auth.updateUser({ phone: phone.trim() });
      if (updateError) throw updateError;
      setSent(true);
      setNotice("We sent a verification code by SMS.");
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send the SMS code.");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    setError(null);
    if (!code.trim()) {
      setError("Enter the code from your SMS.");
      return;
    }
    setBusy(true);
    try {
      const { error: verifyError } = await requireSupabase().auth.verifyOtp({
        phone: phone.trim(),
        token: code.trim(),
        type: "phone_change",
      });
      if (verifyError) throw verifyError;
      router.replace("/customer/portal");
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : "Could not verify this code.");
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <Text variant="titleMedium" style={styles.title}>Sign in to verify your account</Text>
          <LiquidGlassButton variant="primary" onPress={() => router.replace("/customer/login")}>
            Member sign in
          </LiquidGlassButton>
        </View>
      </SafeAreaView>
    );
  }

  if (phoneVerified) {
    return null;
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={[commonStyles.page, styles.content]} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <BrandMark size={40} />
            <Text variant="titleLarge" style={styles.title}>Verify your account</Text>
          </View>
          <Panel style={styles.card}>
            <Text variant="bodyMedium" style={styles.subtitle}>
              {emailVerified
                ? `Email verified: ${user?.email}. Verify your phone to continue.`
                : `Confirm the email sent to ${user?.email}, then return here to verify your phone.`}
            </Text>
            {!emailVerified ? (
              <LiquidGlassButton
                variant="tinted"
                disabled={busy || !isSupabaseConfigured}
                onPress={async () => {
                  setError(null);
                  setNotice(null);
                  try {
                    if (!user?.email) throw new Error("No email address is associated with this account.");
                    const { error: resendError } = await requireSupabase().auth.resend({
                      type: "signup",
                      email: user.email,
                      options: { emailRedirectTo: customerAuthRedirectUrl() },
                    });
                    if (resendError) throw resendError;
                    setNotice("A new confirmation email has been sent.");
                  } catch (resendError) {
                    setError(resendError instanceof Error ? resendError.message : "Could not resend the email.");
                  }
                }}
              >
                Resend confirmation email
              </LiquidGlassButton>
            ) : (
              <>
                <TextInput
                  label="Phone number"
                  value={phone}
                  onChangeText={setPhone}
                  mode="outlined"
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  placeholder="+919876543210"
                  style={styles.input}
                />
                {sent ? (
                  <TextInput
                    label="SMS verification code"
                    value={code}
                    onChangeText={setCode}
                    mode="outlined"
                    keyboardType="number-pad"
                    autoCapitalize="none"
                    style={styles.input}
                  />
                ) : null}
                <LiquidGlassButton
                  variant="primary"
                  fullWidth
                  loading={busy}
                  disabled={busy || !isSupabaseConfigured}
                  onPress={() => void (sent ? verifyCode() : sendCode())}
                >
                  {sent ? "Verify phone" : "Send SMS code"}
                </LiquidGlassButton>
              </>
            )}
            {notice ? <Text variant="bodySmall" style={styles.notice}>{notice}</Text> : null}
            {error ? <Text variant="bodySmall" style={styles.error}>{error}</Text> : null}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  brand: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  card: { width: "100%", maxWidth: 480, padding: 24, gap: 16 },
  title: { color: palette.onSurface, fontWeight: "700" },
  subtitle: { color: palette.onSurfaceVariant, lineHeight: 22 },
  input: { backgroundColor: palette.surfaceContainerLowest },
  notice: { color: palette.primary },
  error: { color: palette.error },
});
