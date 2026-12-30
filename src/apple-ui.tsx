import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import { PropsWithChildren, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "react-native-paper";
import { useAuth } from "./auth";
import { BrandMark, useResponsiveLayout } from "./components";
import { motionDuration, motionEasing, MotionFadeSlide, useReducedMotion } from "./motion";
import { fontFamilies, glassElevation, radius, webBackdropBlur, webSmoothTransition } from "./theme";
import { useAppTheme } from "./theme-context";

type NavLinkItem = {
  label: string;
  href: Href;
  match: string;
};

const NAV_LINKS: NavLinkItem[] = [
  { label: "Memberships", href: "/customer", match: "/customer" },
  { label: "Portal", href: "/customer/portal", match: "/customer/portal" },
  { label: "Community", href: "/customer/community", match: "/customer/community" },
  { label: "Staff", href: "/login", match: "/login" },
];

function NavLink({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      // @ts-expect-error web hover handlers supported by react-native-web
      onMouseEnter={Platform.OS === "web" ? () => setHovered(true) : undefined}
      onMouseLeave={Platform.OS === "web" ? () => setHovered(false) : undefined}
      style={[
        styles.navLink,
        Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
      ]}
    >
      <Text
        style={[
          styles.navLinkText,
          {
            color: active || hovered ? colors.onSurface : "rgba(20, 22, 46, 0.65)",
            ...(webSmoothTransition(200) as Record<string, unknown>),
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Apple.com-inspired frosted dark global navigation bar with responsive mobile curtain menu.
 */
export function AppleGlobalNav({
  rightExtra,
}: {
  rightExtra?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { colors } = useAppTheme();
  const { session, isAdmin } = useAuth();
  const { layoutWidth } = useResponsiveLayout();
  const isCompact = layoutWidth < 760;
  const [menuOpen, setMenuOpen] = useState(false);
  const [ctaHovered, setCtaHovered] = useState(false);
  const [signInHovered, setSignInHovered] = useState(false);
  const reducedMotion = useReducedMotion();
  const curtainAnim = useRef(new Animated.Value(0)).current;

  const openMenu = () => {
    setMenuOpen(true);
    if (reducedMotion) {
      curtainAnim.setValue(1);
      return;
    }
    curtainAnim.setValue(0);
    Animated.timing(curtainAnim, {
      toValue: 1,
      duration: motionDuration.medium1,
      easing: motionEasing.appleReveal,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  const closeMenu = (afterClose?: () => void) => {
    if (reducedMotion) {
      setMenuOpen(false);
      afterClose?.();
      return;
    }
    Animated.timing(curtainAnim, {
      toValue: 0,
      duration: motionDuration.short3,
      easing: motionEasing.standardAccelerate,
      useNativeDriver: Platform.OS !== "web",
    }).start(() => {
      setMenuOpen(false);
      afterClose?.();
    });
  };

  const isLinkActive = (match: string) => {
    if (match === "/customer") return pathname === "/customer" || pathname === "/customer/index";
    return pathname === match;
  };

  const stickyStyle: ViewStyle =
    Platform.OS === "web"
      ? ({ position: "sticky", top: 0, zIndex: 100 } as unknown as ViewStyle)
      : {};

  const primaryHref: Href = session ? (isAdmin ? "/(tabs)" : "/customer/portal") : "/customer/signup";
  const primaryLabel = session ? (isAdmin ? "Console" : "Open App") : "Join";

  const activeNavLinks: NavLinkItem[] = useMemo(() => {
    if (session && !isAdmin) {
      return [
        { label: "Memberships", href: "/customer", match: "/customer" },
        { label: "Home", href: "/customer/portal", match: "/customer/portal" },
        { label: "Workouts", href: "/customer/community", match: "/customer/community" },
        { label: "Profile", href: "/customer/profile", match: "/customer/profile" },
      ];
    }
    return NAV_LINKS;
  }, [isAdmin, session]);

  return (
    <>
      <View
        style={[
          styles.globalNavShell,
          stickyStyle,
          {
            backgroundColor: "rgba(255, 255, 255, 0.86)",
            borderBottomColor: "rgba(20, 22, 46, 0.08)",
            ...(webBackdropBlur(20, 180, 1) as ViewStyle),
          },
        ]}
      >
        <View style={styles.globalNavInner}>
          <Pressable
            onPress={() => router.push("/customer")}
            accessibilityRole="link"
            accessibilityLabel="Pulse Club home"
            style={[
              styles.brandGroup,
              Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
            ]}
          >
            <BrandMark size={28} />
            <Text style={[styles.brandWordmark, { color: colors.onSurface }]}>
              Pulse Club
            </Text>
          </Pressable>

          {!isCompact ? (
            <View style={styles.centerLinks}>
              {activeNavLinks.map((item) => (
                <NavLink
                  key={item.match}
                  label={item.label}
                  active={isLinkActive(item.match)}
                  onPress={() => router.push(item.href)}
                />
              ))}
            </View>
          ) : null}

          <View style={styles.rightActions}>
            {rightExtra}
            {!session && !isCompact ? (
              <Pressable
                onPress={() => router.push("/customer/login")}
                accessibilityRole="link"
                // @ts-expect-error web hover handlers supported by react-native-web
                onMouseEnter={Platform.OS === "web" ? () => setSignInHovered(true) : undefined}
                onMouseLeave={Platform.OS === "web" ? () => setSignInHovered(false) : undefined}
                style={[
                  styles.navLink,
                  Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Text
                  style={[
                    styles.navLinkText,
                    { color: signInHovered ? colors.onSurface : "rgba(20, 22, 46, 0.72)" },
                  ]}
                >
                  Sign in
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => router.push(primaryHref)}
              accessibilityRole="button"
              accessibilityLabel={primaryLabel}
              // @ts-expect-error web hover handlers supported by react-native-web
              onMouseEnter={Platform.OS === "web" ? () => setCtaHovered(true) : undefined}
              onMouseLeave={Platform.OS === "web" ? () => setCtaHovered(false) : undefined}
              style={[
                styles.navPillCta,
                {
                  backgroundColor: ctaHovered ? "#4347E8" : colors.primary,
                  ...(webSmoothTransition(220) as ViewStyle),
                  ...(Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : {}),
                },
              ]}
            >
              <Text style={styles.navPillCtaText}>{primaryLabel}</Text>
            </Pressable>

            {isCompact ? (
              <Pressable
                onPress={openMenu}
                accessibilityRole="button"
                accessibilityLabel="Open navigation menu"
                style={styles.mobileMenuBtn}
              >
                <MaterialCommunityIcons name="menu" size={20} color={colors.onSurface} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => closeMenu()}
      >
        <Animated.View
          style={[
            styles.mobileCurtain,
            {
              opacity: curtainAnim,
              backgroundColor: "rgba(248, 249, 254, 0.97)",
              ...(webBackdropBlur(26, 180, 1) as ViewStyle),
            },
          ]}
        >
          <SafeAreaView style={styles.mobileCurtainSafe} edges={["top", "bottom"]}>
            <View style={styles.mobileCurtainHeader}>
              <View style={styles.brandGroup}>
                <BrandMark size={30} />
                <Text style={[styles.brandWordmark, { color: colors.onSurface }]}>Pulse Club</Text>
              </View>
              <Pressable
                onPress={() => closeMenu()}
                accessibilityRole="button"
                accessibilityLabel="Close navigation menu"
                style={styles.mobileMenuBtn}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.onSurface} />
              </Pressable>
            </View>

            <View style={styles.mobileCurtainLinks}>
              {activeNavLinks.map((item, idx) => (
                <MotionFadeSlide
                  key={item.match}
                  delay={40 + idx * 45}
                  duration={motionDuration.medium2}
                  offset={12}
                >
                  <Pressable
                    onPress={() => closeMenu(() => router.push(item.href))}
                    style={styles.mobileCurtainRow}
                  >
                    <Text
                      style={[
                        styles.mobileCurtainLinkText,
                        { color: isLinkActive(item.match) ? colors.onPrimaryContainer : colors.onSurface },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={22}
                      color="rgba(20, 22, 46, 0.35)"
                    />
                  </Pressable>
                </MotionFadeSlide>
              ))}
              {!session ? (
                <MotionFadeSlide delay={220} duration={motionDuration.medium2} offset={12}>
                  <Pressable
                    onPress={() => closeMenu(() => router.push("/customer/login"))}
                    style={styles.mobileCurtainRow}
                  >
                    <Text style={[styles.mobileCurtainLinkText, { color: colors.onSurface }]}>
                      Member sign in
                    </Text>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={22}
                      color="rgba(20, 22, 46, 0.35)"
                    />
                  </Pressable>
                </MotionFadeSlide>
              ) : null}
            </View>
          </SafeAreaView>
        </Animated.View>
      </Modal>
    </>
  );
}

/**
 * Apple.com chevron link ("Learn more >") whose chevron glides right on hover.
 */
export function AppleChevronLink({
  label,
  onPress,
  size = "medium",
  color,
}: {
  label: string;
  onPress: () => void;
  size?: "small" | "medium" | "large";
  color?: string;
}) {
  const { colors } = useAppTheme();
  const [hovered, setHovered] = useState(false);
  const shift = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion();
  const linkColor = color ?? colors.onPrimaryContainer;

  const fontSize = size === "large" ? 19 : size === "small" ? 14 : 16;

  useEffect(() => {
    if (reducedMotion) {
      shift.setValue(0);
      return;
    }
    Animated.timing(shift, {
      toValue: hovered ? 4 : 0,
      duration: 240,
      easing: motionEasing.appleHover,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [hovered, reducedMotion, shift]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      // @ts-expect-error web hover handlers supported by react-native-web
      onMouseEnter={Platform.OS === "web" ? () => setHovered(true) : undefined}
      onMouseLeave={Platform.OS === "web" ? () => setHovered(false) : undefined}
      style={[
        styles.chevronLink,
        Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
      ]}
    >
      <Text
        style={{
          color: linkColor,
          fontFamily: fontFamilies.regular,
          fontSize,
          textDecorationLine: hovered ? "underline" : "none",
        }}
      >
        {label}
      </Text>
      <Animated.View style={{ transform: [{ translateX: shift }] }}>
        <MaterialCommunityIcons name="chevron-right" size={fontSize + 2} color={linkColor} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * Apple.com-style pill segmented selector with a smoothly sliding capsule thumb.
 */
export function AppleSegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  compact = false,
}: {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
}) {
  const { colors } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const [layouts, setLayouts] = useState<Record<number, { x: number; width: number }>>({});
  const thumbX = useRef(new Animated.Value(0)).current;
  const thumbWidth = useRef(new Animated.Value(0)).current;
  const hasInitialized = useRef(false);

  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const activeLayout = layouts[selectedIndex];

  useEffect(() => {
    if (!activeLayout) return;
    if (!hasInitialized.current || reducedMotion) {
      thumbX.setValue(activeLayout.x);
      thumbWidth.setValue(activeLayout.width);
      hasInitialized.current = true;
      return;
    }
    Animated.parallel([
      Animated.spring(thumbX, {
        toValue: activeLayout.x,
        tension: 250,
        friction: 24,
        useNativeDriver: false,
      }),
      Animated.spring(thumbWidth, {
        toValue: activeLayout.width,
        tension: 250,
        friction: 24,
        useNativeDriver: false,
      }),
    ]).start();
  }, [activeLayout, reducedMotion, thumbWidth, thumbX]);

  const onItemLayout = (index: number) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setLayouts((prev) => {
      const existing = prev[index];
      if (existing && existing.x === x && existing.width === width) return prev;
      return { ...prev, [index]: { x, width } };
    });
  };

  return (
    <View
      style={[
        styles.segmentedShell,
        compact && styles.segmentedShellCompact,
        {
          backgroundColor: colors.surfaceContainer,
          borderColor: "rgba(20, 22, 46, 0.08)",
        },
      ]}
    >
      {activeLayout ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentedThumb,
            {
              left: thumbX,
              width: thumbWidth,
              top: compact ? 3 : 4,
              bottom: compact ? 3 : 4,
              backgroundColor: colors.surface,
              borderColor: "rgba(20, 22, 46, 0.08)",
              ...(glassElevation("light", 1, false) as ViewStyle),
            },
          ]}
        />
      ) : null}

      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onLayout={onItemLayout(index)}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[
              styles.segmentedOption,
              compact && styles.segmentedOptionCompact,
              option.disabled && { opacity: 0.45 },
              Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segmentedLabel,
                compact && styles.segmentedLabelCompact,
                {
                  color: selected ? colors.onSurface : colors.onSurfaceVariant,
                  fontFamily: selected ? fontFamilies.medium : fontFamilies.regular,
                  fontWeight: selected ? "600" : "400",
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Apple.com Bento tile with subtle rim highlight and smooth hover scale.
 */
export function AppleBentoCard({
  children,
  style,
}: PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
}>) {
  const { colors } = useAppTheme();
  const [hovered, setHovered] = useState(false);

  const webHoverStyle: ViewStyle =
    Platform.OS === "web"
      ? ({
          transform: [{ scale: hovered ? 1.008 : 1 }],
          ...(webSmoothTransition(360) as ViewStyle),
        } as ViewStyle)
      : {};

  return (
    <View
      onMouseEnter={Platform.OS === "web" ? () => setHovered(true) : undefined}
      onMouseLeave={Platform.OS === "web" ? () => setHovered(false) : undefined}
      style={[
        styles.bentoCard,
        {
          backgroundColor: colors.surface,
          borderColor: hovered ? "rgba(82, 86, 245, 0.28)" : "rgba(20, 22, 46, 0.08)",
          ...(glassElevation("light", hovered ? 2 : 1) as ViewStyle),
        },
        webHoverStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Apple.com-style minimal dark footer with legal note and inline directory links.
 */
export function AppleFooter() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { isWide } = useResponsiveLayout();

  const footerLinks: { label: string; href: Href }[] = useMemo(
    () => [
      { label: "Memberships", href: "/customer" },
      { label: "Member Portal", href: "/customer/portal" },
      { label: "Community", href: "/customer/community" },
      { label: "Member Sign In", href: "/customer/login" },
      { label: "Staff Console", href: "/login" },
    ],
    [],
  );

  return (
    <View
      style={[
        styles.footerWrap,
        {
          backgroundColor: colors.surfaceContainerLow,
          borderTopColor: "rgba(20, 22, 46, 0.08)",
        },
      ]}
    >
      <View style={[styles.footerInner, isWide && styles.footerInnerWide]}>
        <Text style={[styles.footerNote, { color: colors.onSurfaceVariant }]}>
          All membership prices are listed in INR. Checkout and optional recurring auto-pay are processed securely via Razorpay.
        </Text>
        <View style={[styles.footerDivider, { backgroundColor: "rgba(20, 22, 46, 0.08)" }]} />
        <View style={styles.footerBottom}>
          <Text style={[styles.footerBrand, { color: colors.onSurfaceVariant }]}>
            Pulse Club
          </Text>
          <View style={styles.footerLinks}>
            {footerLinks.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => router.push(item.href)}
                accessibilityRole="link"
                style={Platform.OS === "web" ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined}
              >
                <Text style={[styles.footerLinkText, { color: colors.onSurfaceVariant }]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  globalNavShell: {
    width: "100%",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  globalNavInner: {
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
    height: 52,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandWordmark: {
    fontFamily: fontFamilies.medium,
    fontWeight: "600",
    fontSize: 15,
    letterSpacing: -0.2,
  },
  centerLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 26,
  },
  navLink: {
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  navLinkText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    letterSpacing: -0.05,
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  navPillCta: {
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  navPillCtaText: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    fontWeight: "500",
  },
  mobileMenuBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  mobileCurtain: {
    flex: 1,
  },
  mobileCurtainSafe: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  mobileCurtainHeader: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  mobileCurtainLinks: {
    gap: 4,
  },
  mobileCurtainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(20, 22, 46, 0.08)",
  },
  mobileCurtainLinkText: {
    fontFamily: fontFamilies.bold,
    fontSize: 26,
    fontWeight: "600",
    letterSpacing: -0.4,
  },
  chevronLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
  },
  segmentedShell: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 4,
    alignSelf: "center",
  },
  segmentedShellCompact: {
    padding: 3,
    alignSelf: "stretch",
  },
  segmentedThumb: {
    position: "absolute",
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  segmentedOption: {
    flex: 1,
    minWidth: 74,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  segmentedOptionCompact: {
    minWidth: 0,
    paddingHorizontal: 6,
    paddingVertical: 7,
  },
  segmentedLabel: {
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  segmentedLabelCompact: {
    fontSize: 12.5,
  },
  bentoCard: {
    borderRadius: radius.card,
    borderWidth: 1,
    padding: 28,
    overflow: "hidden",
  },
  footerWrap: {
    width: "100%",
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 24,
  },
  footerInner: {
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
    gap: 14,
  },
  footerInnerWide: {
    paddingHorizontal: 32,
  },
  footerNote: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  footerDivider: {
    height: StyleSheet.hairlineWidth,
    width: "100%",
  },
  footerBottom: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  footerBrand: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 18,
  },
  footerLinkText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
});
