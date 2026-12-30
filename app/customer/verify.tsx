import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as NativeTextInput,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { customerAuthRedirectUrl } from "../../src/customer-auth";
import { BrandLogo } from "../../src/brand-logo";
import { MotionFadeSlide, MotionSpringPress, motionDuration } from "../../src/motion";
import { CurvedSheetTop, WaveRibbonBackground } from "../../src/pulse-wave";
import { isSupabaseConfigured, requireSupabase } from "../../src/supabase";
import { brandWaveColors, fontFamilies, glassElevation, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerVerificationScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const responsiveScale = Math.max(1, fontScale);
  const fieldRowHeight = 48 * responsiveScale;
  const primaryButtonStyle = {
    height: 50 * responsiveScale,
    borderRadius: 25 * responsiveScale,
  };
  const isDesktopCard = width / responsiveScale >= 620;
  const { session, signOut } = useAuth();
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
  const [focusedField, setFocusedField] = useState<"phone" | "code" | null>(null);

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
      <View style={[styles.outerBg, isDesktopCard && styles.outerBgDesktop]}>
        <StatusBar style="light" />
        <View style={isDesktopCard ? styles.desktopCard : styles.mobileShell}>
          <View style={[styles.waveHeader, { height: 245 * responsiveScale }]}>
            <WaveRibbonBackground />
            <SafeAreaView edges={isDesktopCard ? [] : ["top"]} style={styles.headerSafe}>
              <View style={styles.brandLockup}>
                <BrandLogo size={28} />
                <Text style={styles.brandLockupText}>Pulse Club</Text>
              </View>
              <View style={styles.headerTitleWrap}>
                <Text style={styles.headerTitle}>Account security</Text>
                <Text style={styles.headerSubtitle}>Sign in to verify your account.</Text>
              </View>
            </SafeAreaView>
            <View style={styles.curvedLipWrap}>
              <CurvedSheetTop fill="#FFFFFF" height={34} />
            </View>
          </View>
          <View style={styles.whiteSheet}>
            <MotionSpringPress onPress={() => router.replace("/customer/login")} scaleTo={0.98}>
              <View style={[styles.primaryCta, primaryButtonStyle]}>
                <Text style={styles.primaryCtaText}>Go to sign in</Text>
              </View>
            </MotionSpringPress>
          </View>
        </View>
      </View>
    );
  }

  if (phoneVerified) {
    return null;
  }

  return (
    <View style={[styles.outerBg, isDesktopCard && styles.outerBgDesktop]}>
      <StatusBar style="light" />
      <View style={isDesktopCard ? styles.desktopCard : styles.mobileShell}>
        <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView
            contentContainerStyle={[styles.scrollContent, !isDesktopCard && { minHeight: height }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.waveHeader, { height: 245 * responsiveScale }]}>
              <WaveRibbonBackground />
              <SafeAreaView edges={isDesktopCard ? [] : ["top"]} style={styles.headerSafe}>
                <View style={styles.topRow}>
                  <View style={styles.brandLockup}>
                    <BrandLogo size={28} />
                    <Text style={styles.brandLockupText}>Pulse Club</Text>
                  </View>
                  <Pressable
                    onPress={() => void signOut().then(() => router.replace("/customer/login"))}
                    hitSlop={8}
                    style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                  >
                    <View style={styles.headerChip}>
                      <Text style={styles.headerChipText}>Sign out</Text>
                    </View>
                  </Pressable>
                </View>

                <MotionFadeSlide delay={40} duration={motionDuration.medium2} offset={14}>
                  <View style={styles.headerTitleWrap}>
                    <Text style={styles.headerTitle}>Verify your{"\n"}account</Text>
                    <Text style={styles.headerSubtitle}>
                      {emailVerified
                        ? `Email verified (${user?.email}). Confirm your phone to continue.`
                        : `Confirm the email sent to ${user?.email}, then verify your phone.`}
                    </Text>
                  </View>
                </MotionFadeSlide>
              </SafeAreaView>
              <View style={styles.curvedLipWrap}>
                <CurvedSheetTop fill="#FFFFFF" height={34} />
              </View>
            </View>

            <View style={styles.whiteSheet}>
              {!emailVerified ? (
                <View style={styles.verifyBlock}>
                  <View style={styles.infoBanner}>
                    <MaterialCommunityIcons name="email-check-outline" size={18} color={colors.primary} />
                    <Text style={styles.infoText}>
                      Open the confirmation email we sent to {user?.email}, then refresh or sign back in.
                    </Text>
                  </View>
                  <MotionSpringPress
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
                    disabled={busy || !isSupabaseConfigured}
                    scaleTo={0.98}
                  >
                    <View style={[styles.primaryCta, primaryButtonStyle]}>
                      <Text style={styles.primaryCtaText}>Resend confirmation email</Text>
                    </View>
                  </MotionSpringPress>
                </View>
              ) : (
                <View style={styles.verifyBlock}>
                  <View
                    style={[
                      styles.fieldRow,
                      {
                        height: fieldRowHeight,
                        borderBottomColor: focusedField === "phone" ? colors.primary : "#E8EAF4",
                        borderBottomWidth: focusedField === "phone" ? 1.5 : 1,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="phone-outline"
                      size={18}
                      color={focusedField === "phone" ? colors.primary : "#6862EA"}
                      style={styles.fieldIcon}
                    />
                    <NativeTextInput
                      accessibilityLabel="Phone number"
                      value={phone}
                      onChangeText={setPhone}
                      placeholder="+919876543210"
                      placeholderTextColor="#9599B2"
                      keyboardType="phone-pad"
                      autoCapitalize="none"
                      onFocus={() => setFocusedField("phone")}
                      onBlur={() => setFocusedField(null)}
                      style={[
                        styles.fieldInput,
                        { color: colors.onSurface },
                        Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as ViewStyle) : undefined,
                      ]}
                    />
                  </View>

                  {sent ? (
                    <View
                      style={[
                        styles.fieldRow,
                        {
                          height: fieldRowHeight,
                          borderBottomColor: focusedField === "code" ? colors.primary : "#E8EAF4",
                          borderBottomWidth: focusedField === "code" ? 1.5 : 1,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="message-lock-outline"
                        size={18}
                        color={focusedField === "code" ? colors.primary : "#6862EA"}
                        style={styles.fieldIcon}
                      />
                      <NativeTextInput
                        accessibilityLabel="SMS verification code"
                        value={code}
                        onChangeText={setCode}
                        placeholder="SMS verification code"
                        placeholderTextColor="#9599B2"
                        keyboardType="number-pad"
                        autoCapitalize="none"
                        onFocus={() => setFocusedField("code")}
                        onBlur={() => setFocusedField(null)}
                        style={[
                          styles.fieldInput,
                          { color: colors.onSurface },
                          Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as ViewStyle) : undefined,
                        ]}
                      />
                    </View>
                  ) : null}

                  <MotionSpringPress
                    onPress={() => void (sent ? verifyCode() : sendCode())}
                    disabled={busy || !isSupabaseConfigured}
                    scaleTo={0.98}
                  >
                    <View style={[styles.primaryCta, primaryButtonStyle]}>
                      {busy ? (
                        <ActivityIndicator size={18} color="#FFFFFF" />
                      ) : (
                        <Text style={styles.primaryCtaText}>
                          {sent ? "Verify phone" : "Send SMS code"}
                        </Text>
                      )}
                    </View>
                  </MotionSpringPress>
                </View>
              )}

              {notice ? (
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeText}>{notice}</Text>
                </View>
              ) : null}
              {error ? (
                <View style={styles.errorBox}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.error} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <View style={styles.footerLinks}>
                <Pressable
                  onPress={() => router.replace("/customer")}
                  style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                >
                  <Text style={styles.footerLinkText}>Browse memberships</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  outerBg: { flex: 1, backgroundColor: "#FFFFFF" },
  outerBgDesktop: {
    backgroundColor: "#EEF1FC",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  mobileShell: { flex: 1, width: "100%", backgroundColor: "#FFFFFF" },
  desktopCard: {
    width: "100%",
    maxWidth: 430,
    borderRadius: 34,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(82, 86, 245, 0.12)",
    ...(glassElevation("light", 3) as ViewStyle),
  },
  scrollContent: { flexGrow: 1 },
  waveHeader: {
    height: 245,
    width: "100%",
    position: "relative",
    overflow: "hidden",
    backgroundColor: brandWaveColors.deepMidnight,
  },
  headerSafe: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 40,
    justifyContent: "space-between",
    zIndex: 2,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandLockup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandLockupText: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  headerChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.28)",
  },
  headerChipText: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    fontWeight: "600",
  },
  headerTitleWrap: {
    gap: 6,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.medium,
    fontSize: 30,
    lineHeight: 35,
    fontWeight: "500",
    letterSpacing: -0.6,
  },
  headerSubtitle: {
    color: "rgba(255, 255, 255, 0.84)",
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  curvedLipWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 3,
  },
  whiteSheet: {
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 26,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 16,
  },
  verifyBlock: { gap: 16 },
  infoBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#F0F2FF",
    borderRadius: radius.small,
    padding: 12,
  },
  infoText: {
    flex: 1,
    color: "#2B3078",
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    gap: 12,
  },
  fieldIcon: { width: 20, textAlign: "center" },
  fieldInput: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    paddingVertical: 8,
  },
  primaryCta: {
    height: 50,
    borderRadius: 25,
    backgroundColor: brandWaveColors.primaryButton,
    alignItems: "center",
    justifyContent: "center",
    ...(glassElevation("light", 2, false) as ViewStyle),
  },
  primaryCtaText: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.medium,
    fontSize: 15.5,
    fontWeight: "600",
  },
  noticeBox: {
    backgroundColor: "#F0F2FF",
    borderRadius: radius.small,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeText: { color: "#333899", fontSize: 13 },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FFF1F2",
    borderRadius: radius.small,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#FECDD3",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: { flex: 1, color: "#C62828", fontSize: 12.5, lineHeight: 17 },
  footerLinks: {
    marginTop: "auto",
    alignItems: "center",
    paddingTop: 8,
  },
  footerLinkText: {
    color: withAlpha("#14162E", 0.55),
    fontFamily: fontFamilies.medium,
    fontSize: 12.5,
  },
});
