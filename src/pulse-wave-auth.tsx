import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { createElement, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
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
import { useAuth } from "./auth";
import { BrandLogo } from "./brand-logo";
import { beginGoogleSignIn, customerAuthRedirectUrl } from "./customer-auth";
import { MotionSpringPress, useReducedMotion } from "./motion";
import { CurvedSheetTop, WaveRibbonBackground } from "./pulse-wave";
import { isSupabaseConfigured, requireSupabase } from "./supabase";
import { brandWaveColors, fontFamilies, glassElevation, radius, webSmoothTransition, withAlpha } from "./theme";
import { useAppTheme } from "./theme-context";

export type AuthFlowMode = "login" | "signup" | "forgot";

let hasPlayedLaunchSplash = false;

const useNativeDriver = Platform.OS !== "web";

function GoogleGlyph({ size = 20 }: { size?: number }) {
  if (Platform.OS === "web") {
    return createElement(
      "svg",
      {
        viewBox: "0 0 24 24",
        width: size,
        height: size,
        "aria-hidden": true,
        style: { display: "block" },
      },
      [
        createElement("path", {
          key: "b",
          fill: "#4285F4",
          d: "M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z",
        }),
        createElement("path", {
          key: "g",
          fill: "#34A853",
          d: "M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z",
        }),
        createElement("path", {
          key: "y",
          fill: "#FBBC05",
          d: "M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z",
        }),
        createElement("path", {
          key: "r",
          fill: "#EA4335",
          d: "M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z",
        }),
      ],
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#EEF0FC",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#4285F4", fontFamily: fontFamilies.bold, fontSize: size * 0.68, fontWeight: "700" }}>
        G
      </Text>
    </View>
  );
}

function MinimalSheetField({
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry = false,
  showPasswordToggle = false,
  passwordVisible = false,
  onTogglePassword,
  keyboardType = "default",
  autoCapitalize = "none",
  autoComplete,
  returnKeyType = "next",
  onSubmitEditing,
  accessibilityLabel,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  showPasswordToggle?: boolean;
  passwordVisible?: boolean;
  onTogglePassword?: () => void;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "words";
  autoComplete?: "name" | "email" | "password" | "tel" | "off";
  returnKeyType?: "next" | "go" | "done";
  onSubmitEditing?: () => void;
  accessibilityLabel: string;
}) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        fieldStyles.row,
        {
          borderBottomColor: focused ? colors.primary : "#E8EAF4",
          borderBottomWidth: focused ? 1.5 : 1,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={18}
        color={focused ? colors.primary : "#6862EA"}
        style={fieldStyles.leadingIcon}
      />
      <NativeTextInput
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9599B2"
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        autoComplete={autoComplete}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          fieldStyles.input,
          { color: colors.onSurface },
          Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as ViewStyle) : undefined,
        ]}
      />
      {showPasswordToggle && onTogglePassword ? (
        <Pressable
          onPress={onTogglePassword}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={passwordVisible ? `Hide ${accessibilityLabel}` : `Show ${accessibilityLabel}`}
          style={fieldStyles.trailingBtn}
        >
          <MaterialCommunityIcons
            name={passwordVisible ? "eye-outline" : "eye-off-outline"}
            size={18}
            color="#8F94AD"
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    paddingHorizontal: 2,
    gap: 12,
  },
  leadingIcon: {
    width: 20,
    textAlign: "center",
  },
  input: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    paddingVertical: 8,
    minWidth: 0,
  },
  trailingBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});

export function PulseWaveAuthScreen({
  initialMode = "login",
  variant = "customer",
  playSplashOnMount = false,
  checkEmail = false,
  planTermId,
}: {
  initialMode?: AuthFlowMode;
  variant?: "customer" | "staff";
  playSplashOnMount?: boolean;
  checkEmail?: boolean;
  planTermId?: string;
}) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const { session, isAdmin, loading: authLoading, error: sessionError } = useAuth();

  const isDesktopCard = width >= 620;
  const shouldPlaySplash =
    playSplashOnMount &&
    variant === "customer" &&
    initialMode === "login" &&
    !hasPlayedLaunchSplash &&
    !reducedMotion;

  const [mode, setMode] = useState<AuthFlowMode>(initialMode);
  const [splashDone, setSplashDone] = useState(!shouldPlaySplash);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    checkEmail ? "Check your email for a confirmation link, then return here to sign in." : null,
  );

  // Splash animation drivers
  const crestMerge = useRef(new Animated.Value(shouldPlaySplash ? 0 : 1)).current;
  const wordmarkReveal = useRef(new Animated.Value(shouldPlaySplash ? 0 : 1)).current;
  const splashFade = useRef(new Animated.Value(shouldPlaySplash ? 1 : 0)).current;
  const sheetReveal = useRef(new Animated.Value(shouldPlaySplash ? 0 : 1)).current;

  // Mode morph animation drivers: 0 = login, 1 = signup
  const signupAnim = useRef(new Animated.Value(initialMode === "signup" ? 1 : 0)).current;
  const forgotAnim = useRef(new Animated.Value(initialMode === "forgot" ? 1 : 0)).current;
  const contentFade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (authLoading || !session) return;
    if (variant === "staff") {
      if (isAdmin) router.replace("/(tabs)");
      return;
    }
    router.replace(
      isAdmin
        ? "/(tabs)"
        : session.user.phone_confirmed_at
          ? "/customer/portal"
          : "/customer/verify",
    );
  }, [authLoading, isAdmin, router, session, variant]);

  // Run the launch splash choreography once per fresh launch
  useEffect(() => {
    if (!shouldPlaySplash) {
      hasPlayedLaunchSplash = true;
      return;
    }
    hasPlayedLaunchSplash = true;

    const anim = Animated.sequence([
      Animated.delay(140),
      Animated.timing(crestMerge, {
        toValue: 1,
        duration: 560,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver,
      }),
      Animated.timing(wordmarkReveal, {
        toValue: 1,
        duration: 380,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver,
      }),
      Animated.delay(220),
      Animated.parallel([
        Animated.timing(splashFade, {
          toValue: 0,
          duration: 540,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver,
        }),
        Animated.timing(sheetReveal, {
          toValue: 1,
          duration: 680,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver,
        }),
      ]),
    ]);

    anim.start(({ finished }) => {
      if (finished) setSplashDone(true);
    });
    return () => anim.stop();
  }, [crestMerge, sheetReveal, shouldPlaySplash, splashFade, wordmarkReveal]);

  const switchMode = (nextMode: AuthFlowMode) => {
    if (nextMode === mode) return;
    setError(null);
    setNotice(null);
    setMode(nextMode);

    if (reducedMotion) {
      signupAnim.setValue(nextMode === "signup" ? 1 : 0);
      forgotAnim.setValue(nextMode === "forgot" ? 1 : 0);
      return;
    }

    Animated.sequence([
      Animated.timing(contentFade, {
        toValue: 0.72,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.parallel([
        Animated.timing(signupAnim, {
          toValue: nextMode === "signup" ? 1 : 0,
          duration: 380,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false,
        }),
        Animated.timing(forgotAnim, {
          toValue: nextMode === "forgot" ? 1 : 0,
          duration: 340,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false,
        }),
        Animated.timing(contentFade, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]).start();
  };

  const handleSubmit = async () => {
    setError(null);
    setNotice(null);

    if (variant === "staff") {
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
      return;
    }

    if (mode === "forgot") {
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError("Enter a valid email address.");
        return;
      }
      setBusy(true);
      try {
        const { error: resetError } = await requireSupabase().auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          { redirectTo: customerAuthRedirectUrl() },
        );
        if (resetError) throw resetError;
        setNotice("If an account matches that email, a password reset link has been sent.");
      } catch (resetErr) {
        setError(resetErr instanceof Error ? resetErr.message : "Could not send reset email.");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === "login") {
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
      return;
    }

    // Sign up mode
    if (!fullName.trim() || !phone.trim() || !email.trim() || password.length < 8) {
      setError("Enter your full name, phone number, email, and a password of at least 8 characters.");
      return;
    }
    if (!/^\+[1-9]\d{7,14}$/.test(phone.trim())) {
      setError("Enter your phone number in international format, e.g. +919876543210.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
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
            full_name: fullName.trim(),
            phone_number: phone.trim(),
            selected_plan_term_id: planTermId || undefined,
          },
        },
      });
      if (signUpError) throw signUpError;
      if (data.session) {
        router.replace("/customer/verify");
      } else {
        setNotice("Account created! Check your email for a confirmation link, then sign in.");
        switchMode("login");
      }
    } catch (signUpError) {
      setError(signUpError instanceof Error ? signUpError.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAuth = async () => {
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
      setNotice("If the account is awaiting confirmation, a new link has been sent.");
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "Could not resend confirmation.");
    } finally {
      setBusy(false);
    }
  };

  const staffError = variant === "staff"
    ? (!isSupabaseConfigured
        ? "Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env, then restart Expo."
        : error ?? sessionError ?? (session && !authLoading && !isAdmin
          ? "This account is not authorized as a gym admin. Ask your project owner to grant gym-admin access."
          : null))
    : (!isSupabaseConfigured
        ? "Supabase is not configured. Add the public Supabase URL and key before continuing."
        : error);

  // Animated header height & sheet choreography
  const headerHeight = signupAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [isDesktopCard ? 236 : 258, isDesktopCard ? 194 : 212],
  });

  const fullNameHeight = signupAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 52] });
  const phoneHeight = signupAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 52] });
  const confirmHeight = signupAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 52] });
  const passwordRowHeight = forgotAnim.interpolate({ inputRange: [0, 1], outputRange: [52, 0] });
  const forgotLinkHeight = signupAnim.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });
  const forgotLinkOpacity = signupAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] });
  const socialHeight = forgotAnim.interpolate({ inputRange: [0, 1], outputRange: [110, 0] });

  const sheetTranslateY = sheetReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [160, 0],
  });
  const headerTextTranslateY = sheetReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [26, 0],
  });
  const splashWordmarkShift = wordmarkReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  const headerTitle =
    variant === "staff"
      ? "Staff Portal"
      : mode === "signup"
        ? "Create\nSomething\nNew"
        : mode === "forgot"
          ? "Reset\nPassword"
          : "Welcome Back";

  const headerSubtitle =
    variant === "staff"
      ? "Manage members, daily check-ins, and plans."
      : mode === "signup"
        ? null
        : mode === "forgot"
          ? "We'll send a recovery link to your email."
          : "Pick up right where you left off.";

  const primaryCtaLabel =
    variant === "staff"
      ? "Continue to workspace"
      : mode === "signup"
        ? "Create account"
        : mode === "forgot"
          ? "Send reset link"
          : "Log in";

  const cardShellStyle: ViewStyle = isDesktopCard
    ? {
        width: "100%",
        maxWidth: 430,
        borderRadius: 34,
        overflow: "hidden",
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "rgba(82, 86, 245, 0.12)",
        ...(glassElevation("light", 3) as ViewStyle),
      }
    : {
        flex: 1,
        width: "100%",
        backgroundColor: "#FFFFFF",
      };

  return (
    <View style={[styles.outerBg, isDesktopCard && styles.outerBgDesktop]}>
      <StatusBar style="light" />
      {isDesktopCard ? (
        <View pointerEvents="none" style={styles.desktopAmbientGlow}>
          <View style={[styles.glowOrb, styles.glowOrbTop]} />
          <View style={[styles.glowOrb, styles.glowOrbBottom]} />
        </View>
      ) : null}

      <View style={cardShellStyle}>
        <KeyboardAvoidingView
          style={styles.flex1}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              !isDesktopCard && { minHeight: height },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Layered Indigo / Violet Wave Header */}
            <Animated.View style={[styles.waveHeader, { height: headerHeight }]}>
              <WaveRibbonBackground />

              <SafeAreaView edges={isDesktopCard ? [] : ["top"]} style={styles.headerSafe}>
                {/* Top-Left Lockup: [Crest] Pulse Club  <->  <- Back */}
                <View style={styles.topRow}>
                  {variant === "customer" && mode !== "login" ? (
                    <Pressable
                      onPress={() => switchMode("login")}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel="Back to login"
                      style={[
                        styles.backButton,
                        Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
                      ]}
                    >
                      <MaterialCommunityIcons name="arrow-left" size={18} color="#FFFFFF" />
                      <Text style={styles.backText}>Back</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.brandLockup}>
                      <BrandLogo size={28} />
                      <Text style={styles.brandLockupText}>Pulse Club</Text>
                    </View>
                  )}

                  <Pressable
                    onPress={() => router.push("/customer")}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Browse memberships"
                    style={[
                      styles.headerChip,
                      Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
                    ]}
                  >
                    <Text style={styles.headerChipText}>Plans</Text>
                    <MaterialCommunityIcons name="chevron-right" size={15} color="#FFFFFF" />
                  </Pressable>
                </View>

                {/* Header Title & Subtitle */}
                <Animated.View
                  style={[
                    styles.headerTitleWrap,
                    {
                      opacity: sheetReveal,
                      transform: [{ translateY: headerTextTranslateY }],
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.headerTitle,
                      mode === "signup" && styles.headerTitleSignup,
                    ]}
                  >
                    {headerTitle}
                  </Text>
                  {headerSubtitle ? (
                    <Text style={styles.headerSubtitle}>{headerSubtitle}</Text>
                  ) : null}
                </Animated.View>
              </SafeAreaView>

              {/* Organic White Curved Lip */}
              <View style={styles.curvedLipWrap}>
                <CurvedSheetTop fill="#FFFFFF" height={34} />
              </View>
            </Animated.View>

            {/* White Form Sheet */}
            <Animated.View
              style={[
                styles.whiteSheet,
                {
                  opacity: sheetReveal,
                  transform: [{ translateY: sheetTranslateY }],
                },
              ]}
            >
              <Animated.View style={[styles.sheetInner, { opacity: contentFade }]}>
              {checkEmail && mode === "login" ? (
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeBoxText}>
                    Check your email for a confirmation link, then return here to sign in.
                  </Text>
                  <Pressable onPress={() => void resendConfirmation()}>
                    <Text style={styles.noticeAction}>Resend confirmation</Text>
                  </Pressable>
                </View>
              ) : null}

              {planTermId && mode === "signup" ? (
                <View style={styles.planBanner}>
                  <MaterialCommunityIcons name="check-circle-outline" size={17} color={colors.primary} />
                  <Text style={styles.planBannerText}>
                    Your selected membership will be ready after verification.
                  </Text>
                </View>
              ) : null}

              <View style={styles.fieldsWrap}>
                {/* Full Name (expands in Sign Up) */}
                {variant === "customer" ? (
                  <Animated.View
                    style={{
                      height: fullNameHeight,
                      opacity: signupAnim,
                      overflow: "hidden",
                    }}
                  >
                    <MinimalSheetField
                      icon="account-outline"
                      placeholder="Full name"
                      accessibilityLabel="Full name"
                      value={fullName}
                      onChangeText={setFullName}
                      autoCapitalize="words"
                      autoComplete="name"
                    />
                  </Animated.View>
                ) : null}

                {/* Phone Number (expands in Sign Up) */}
                {variant === "customer" ? (
                  <Animated.View
                    style={{
                      height: phoneHeight,
                      opacity: signupAnim,
                      overflow: "hidden",
                    }}
                  >
                    <MinimalSheetField
                      icon="phone-outline"
                      placeholder="Phone number (+919876543210)"
                      accessibilityLabel="Phone number"
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      autoComplete="tel"
                    />
                  </Animated.View>
                ) : null}

                {/* Email */}
                <MinimalSheetField
                  icon="email-outline"
                  placeholder="Email"
                  accessibilityLabel="Email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoComplete="email"
                  returnKeyType={mode === "forgot" ? "go" : "next"}
                  onSubmitEditing={mode === "forgot" ? () => void handleSubmit() : undefined}
                />

                {/* Password */}
                {mode !== "forgot" ? (
                  <Animated.View style={{ height: passwordRowHeight, overflow: "hidden" }}>
                    <MinimalSheetField
                      icon="lock-outline"
                      placeholder="Password"
                      accessibilityLabel="Password"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      showPasswordToggle
                      passwordVisible={showPassword}
                      onTogglePassword={() => setShowPassword((prev) => !prev)}
                      autoComplete="password"
                      returnKeyType={mode === "login" ? "go" : "next"}
                      onSubmitEditing={mode === "login" ? () => void handleSubmit() : undefined}
                    />
                  </Animated.View>
                ) : null}

                {/* Confirm Password (expands in Sign Up) */}
                {variant === "customer" ? (
                  <Animated.View
                    style={{
                      height: confirmHeight,
                      opacity: signupAnim,
                      overflow: "hidden",
                    }}
                  >
                    <MinimalSheetField
                      icon="shield-check-outline"
                      placeholder="Confirm password"
                      accessibilityLabel="Confirm password"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showConfirmPassword}
                      showPasswordToggle
                      passwordVisible={showConfirmPassword}
                      onTogglePassword={() => setShowConfirmPassword((prev) => !prev)}
                      autoComplete="off"
                      returnKeyType="go"
                      onSubmitEditing={() => void handleSubmit()}
                    />
                  </Animated.View>
                ) : null}
              </View>

              {/* Forgot Password Link (collapses in Sign Up / Forgot) */}
              {variant === "customer" && mode !== "forgot" ? (
                <Animated.View
                  style={{
                    height: forgotLinkHeight,
                    opacity: forgotLinkOpacity,
                    overflow: "hidden",
                    alignItems: "flex-end",
                    justifyContent: "center",
                  }}
                >
                  <Pressable
                    onPress={() => switchMode("forgot")}
                    hitSlop={8}
                    style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                  >
                    <Text style={styles.forgotText}>Forgot password?</Text>
                  </Pressable>
                </Animated.View>
              ) : null}

              {/* Inline feedback banners */}
              {notice && !checkEmail ? (
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeBoxText}>{notice}</Text>
                </View>
              ) : null}
              {staffError ? (
                <View style={styles.errorBox}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={16} color={colors.error} />
                  <Text style={styles.errorText}>{staffError}</Text>
                </View>
              ) : null}

              {/* Primary Indigo Pill CTA */}
              <View style={styles.ctaWrap}>
                <MotionSpringPress
                  onPress={() => void handleSubmit()}
                  disabled={busy || !isSupabaseConfigured}
                  scaleTo={0.98}
                  hoverScale={1.01}
                  accessibilityRole="button"
                  accessibilityLabel={primaryCtaLabel}
                >
                  <View
                    style={[
                      styles.primaryCta,
                      {
                        backgroundColor: brandWaveColors.primaryButton,
                        ...(webSmoothTransition(220) as ViewStyle),
                      },
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator size={18} color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryCtaText}>{primaryCtaLabel}</Text>
                    )}
                  </View>
                </MotionSpringPress>
              </View>

              {/* Social Continue Section */}
              {variant === "customer" && mode !== "forgot" ? (
                <Animated.View style={{ height: socialHeight, overflow: "hidden", justifyContent: "center" }}>
                  <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerLabel}>or continue with</Text>
                    <View style={styles.dividerLine} />
                  </View>

                  <View style={styles.socialRow}>
                    <MotionSpringPress
                      onPress={() => void handleGoogleAuth()}
                      disabled={busy || !isSupabaseConfigured}
                      scaleTo={0.95}
                      hoverScale={1.03}
                      accessibilityRole="button"
                      accessibilityLabel="Continue with Google"
                    >
                      <View style={styles.googleCard}>
                        <GoogleGlyph size={19} />
                        <Text style={styles.googleLabel}>Continue with Google</Text>
                      </View>
                    </MotionSpringPress>
                  </View>
                </Animated.View>
              ) : null}

              {/* Footer Mode Switch & Quick Navigation */}
              <View style={styles.sheetFooter}>
                {variant === "customer" ? (
                  mode === "login" ? (
                    <View style={styles.switchRow}>
                      <Text style={styles.switchMuted}>New here?</Text>
                      <Pressable
                        onPress={() => switchMode("signup")}
                        hitSlop={8}
                        style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                      >
                        <Text style={styles.switchAction}>Sign up</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.switchRow}>
                      <Text style={styles.switchMuted}>Already have an account?</Text>
                      <Pressable
                        onPress={() => switchMode("login")}
                        hitSlop={8}
                        style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                      >
                        <Text style={styles.switchAction}>Log in</Text>
                      </Pressable>
                    </View>
                  )
                ) : (
                  <View style={styles.switchRow}>
                    <Text style={styles.switchMuted}>Member account?</Text>
                    <Pressable
                      onPress={() => router.replace("/customer/login")}
                      hitSlop={8}
                      style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                    >
                      <Text style={styles.switchAction}>Member sign in</Text>
                    </Pressable>
                  </View>
                )}

                <View style={styles.utilityLinks}>
                  <Pressable
                    onPress={() => router.push("/customer")}
                    hitSlop={8}
                    style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                  >
                    <Text style={styles.utilityLinkText}>Browse memberships</Text>
                  </Pressable>
                  <Text style={styles.utilityDot}>·</Text>
                  {variant === "customer" ? (
                    <Pressable
                      onPress={() => router.push("/login")}
                      hitSlop={8}
                      style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                    >
                      <Text style={styles.utilityLinkText}>Staff console</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => router.push("/customer/portal")}
                      hitSlop={8}
                      style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
                    >
                      <Text style={styles.utilityLinkText}>Member portal</Text>
                    </Pressable>
                  )}
                </View>
              </View>
              </Animated.View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Full-Screen Royal Indigo Animated Splash Overlay (plays on initial launch) */}
        {!splashDone ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.splashOverlay,
              { opacity: splashFade },
            ]}
          >
            <View style={styles.splashCenterRow}>
              <BrandLogo size={44} mergeProgress={crestMerge} />
              <Animated.View
                style={{
                  opacity: wordmarkReveal,
                  transform: [{ translateX: splashWordmarkShift }],
                }}
              >
                <Text style={styles.splashWordmark}>Pulse Club</Text>
              </Animated.View>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  outerBg: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  outerBgDesktop: {
    backgroundColor: "#EEF1FC",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  desktopAmbientGlow: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  glowOrb: {
    position: "absolute",
    borderRadius: 999,
  },
  glowOrbTop: {
    width: 560,
    height: 560,
    top: -180,
    left: -120,
    backgroundColor: withAlpha(brandWaveColors.royalIndigo, 0.14),
  },
  glowOrbBottom: {
    width: 520,
    height: 520,
    bottom: -180,
    right: -120,
    backgroundColor: withAlpha(brandWaveColors.orchidLavender, 0.14),
  },
  scrollContent: {
    flexGrow: 1,
  },
  waveHeader: {
    width: "100%",
    position: "relative",
    overflow: "hidden",
    backgroundColor: brandWaveColors.deepMidnight,
    justifyContent: "space-between",
  },
  headerSafe: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 38,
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
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  backText: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.medium,
    fontSize: 15,
    fontWeight: "500",
  },
  headerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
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
    fontSize: 12.5,
    fontWeight: "600",
  },
  headerTitleWrap: {
    gap: 6,
    marginTop: 16,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.medium,
    fontSize: 32,
    lineHeight: 37,
    fontWeight: "500",
    letterSpacing: -0.7,
  },
  headerTitleSignup: {
    fontSize: 29,
    lineHeight: 33,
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
    paddingTop: 10,
    paddingBottom: 26,
  },
  sheetInner: {
    flexGrow: 1,
    gap: 10,
  },
  fieldsWrap: {
    gap: 4,
  },
  forgotText: {
    color: brandWaveColors.primaryButton,
    fontFamily: fontFamilies.medium,
    fontSize: 12.5,
    fontWeight: "600",
  },
  noticeBox: {
    backgroundColor: "#F0F2FF",
    borderRadius: radius.small,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  noticeBoxText: {
    color: "#333899",
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  noticeAction: {
    color: brandWaveColors.primaryButton,
    fontFamily: fontFamilies.medium,
    fontSize: 12.5,
    fontWeight: "600",
  },
  planBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F1F3FF",
    borderRadius: radius.small,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  planBannerText: {
    flex: 1,
    color: "#363A66",
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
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
  errorText: {
    flex: 1,
    color: "#C62828",
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  ctaWrap: {
    marginTop: 8,
  },
  primaryCta: {
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    ...(glassElevation("light", 2, false) as ViewStyle),
  },
  primaryCtaText: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.medium,
    fontSize: 15.5,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E8EAF4",
  },
  dividerLabel: {
    color: "#8E92A9",
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  socialRow: {
    alignItems: "center",
  },
  googleCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 46,
    paddingHorizontal: 22,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E6E8F2",
    ...(glassElevation("light", 1, false) as ViewStyle),
  },
  googleLabel: {
    color: "#14162E",
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    fontWeight: "600",
  },
  sheetFooter: {
    marginTop: "auto",
    paddingTop: 12,
    alignItems: "center",
    gap: 10,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  switchMuted: {
    color: "#6B708A",
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  switchAction: {
    color: brandWaveColors.primaryButton,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    fontWeight: "700",
  },
  utilityLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  utilityLinkText: {
    color: "#888CA5",
    fontFamily: fontFamilies.medium,
    fontSize: 12,
  },
  utilityDot: {
    color: "#C4C7D8",
    fontSize: 12,
  },
  splashOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: brandWaveColors.splashIndigo,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 20,
  },
  splashCenterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  splashWordmark: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
});
