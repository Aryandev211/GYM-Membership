import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Href, usePathname, useRouter } from "expo-router";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  TextInput as NativeTextInput,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Divider,
  Text,
} from "react-native-paper";
import { useAuth } from "./auth";
import { Member, MemberStatus } from "./data";
import {
  LiquidGlassButton,
  LiquidGlassContainer,
  LiquidGlassIconButton,
  LiquidGlassSurface,
} from "./liquid-glass";
import {
  MotionActivePill,
  motionDuration,
  motionEasing,
  MotionSpringPress,
  useReducedMotion,
} from "./motion";
import {
  createCommonStyles,
  fontFamilies,
  glassElevation,
  Palette,
  radius,
  ThemeMode,
  webBackdropBlur,
  withAlpha,
} from "./theme";
import { useAppTheme } from "./theme-context";

export const WIDE_BREAKPOINT = 1024;
export const MEDIUM_BREAKPOINT = 600;

export const navigationItems = [
  {
    label: "Overview",
    href: "/(tabs)",
    segment: "index",
    icon: "view-dashboard-outline",
    activeIcon: "view-dashboard",
  },
  {
    label: "Members",
    href: "/(tabs)/members",
    segment: "members",
    icon: "account-group-outline",
    activeIcon: "account-group",
  },
  {
    label: "Check-in",
    href: "/(tabs)/checkin",
    segment: "checkin",
    icon: "qrcode-scan",
    activeIcon: "qrcode-scan",
  },
  {
    label: "Plans",
    href: "/(tabs)/plans",
    segment: "plans",
    icon: "layers-outline",
    activeIcon: "layers",
  },
] as const satisfies ReadonlyArray<{
  label: string;
  href: Href;
  segment: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  activeIcon: keyof typeof MaterialCommunityIcons.glyphMap;
}>;

function isRouteActive(pathname: string, segment: string) {
  if (segment === "index") {
    return pathname === "/" || pathname === "/(tabs)" || pathname.endsWith("/index");
  }
  return pathname.endsWith(`/${segment}`) || pathname.endsWith(segment);
}

export function useResponsiveLayout() {
  const { width } = useWindowDimensions();
  return {
    width,
    isDesktop: width >= WIDE_BREAKPOINT,
    isTablet: width >= MEDIUM_BREAKPOINT && width < WIDE_BREAKPOINT,
    isMobile: width < MEDIUM_BREAKPOINT,
    isWide: width >= MEDIUM_BREAKPOINT,
  };
}

export function BrandMark({ size = 40 }: { size?: number }) {
  const { colors, mode } = useAppTheme();
  const borderRadius = Math.round(size * 0.28);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius,
        overflow: "hidden",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: withAlpha(colors.primary, 0.5),
        borderTopColor: "rgba(255,255,255,0.55)",
        alignItems: "center",
        justifyContent: "center",
        ...(glassElevation(mode, 2, false) as ViewStyle),
      }}
    >
      <Image
        source={require("../assets/pulse-club-icon.png")}
        accessibilityLabel="Pulse Club"
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const { colors } = useAppTheme();
  const styles = useComponentStyles();
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isMobile } = useResponsiveLayout();

  return (
    <View style={[styles.header, !isMobile && styles.headerWide]}>
      <View style={styles.headerTop}>
        <View style={styles.headerLeft}>
          {isMobile ? <NavigationMenu /> : null}
          <View style={styles.headerTitles}>
            {eyebrow ? (
              <Text numberOfLines={1} style={commonStyles.eyebrow}>
                {eyebrow}
              </Text>
            ) : null}
            <Text
              numberOfLines={1}
              variant={isMobile ? "headlineSmall" : "headlineMedium"}
              style={styles.pageTitle}
            >
              {title}
            </Text>
            {subtitle && !isMobile ? (
              <Text variant="bodyMedium" style={styles.subtitle}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {action ? <View style={styles.headerAction}>{action}</View> : null}
      </View>
      {subtitle && isMobile ? (
        <Text variant="bodyMedium" style={styles.subtitleMobile}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

function useSignOutConfirm() {
  const router = useRouter();
  const { signOut } = useAuth();

  return () => {
    const runSignOut = () => {
      void signOut()
        .then(() => router.replace("/login"))
        .catch((err: unknown) => {
          const message = err instanceof Error ? err.message : "Please try again.";
          if (Platform.OS === "web") {
            window.alert(`Sign out failed: ${message}`);
          } else {
            Alert.alert("Sign out failed", message);
          }
        });
    };

    if (Platform.OS === "web") {
      if (window.confirm("Sign out of your gym admin account?")) runSignOut();
      return;
    }

    Alert.alert("Sign out", "Sign out of your gym admin account?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: runSignOut },
    ]);
  };
}

function NavigationMenu() {
  const [visible, setVisible] = useState(false);
  const { width } = useWindowDimensions();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { session } = useAuth();
  const styles = useComponentStyles();
  const confirmSignOut = useSignOutConfirm();
  const metadata = session?.user.user_metadata;
  const profileName =
    (typeof metadata?.full_name === "string" && metadata.full_name.trim()) ||
    (typeof metadata?.name === "string" && metadata.name.trim()) ||
    session?.user.email?.split("@")[0] ||
    "Gym Administrator";
  const avatarUrl =
    (typeof metadata?.avatar_url === "string" && metadata.avatar_url) ||
    (typeof metadata?.picture === "string" && metadata.picture) ||
    null;
  const initials = profileName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const showInformation = (title: string, message: string) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n\n${message}`);
      return;
    }
    Alert.alert(title, message);
  };

  const drawerWidth = Math.min(width * 0.84, 330);
  const reducedMotion = useReducedMotion();
  const slide = useRef(new Animated.Value(-drawerWidth)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const isClosing = useRef(false);

  const openDrawer = () => {
    isClosing.current = false;
    slide.stopAnimation();
    backdropOpacity.stopAnimation();
    if (reducedMotion) {
      slide.setValue(0);
      backdropOpacity.setValue(1);
      setVisible(true);
      return;
    }
    slide.setValue(-drawerWidth);
    backdropOpacity.setValue(0);
    setVisible(true);
    requestAnimationFrame(() => {
      Animated.parallel([
        Animated.spring(slide, {
          toValue: 0,
          tension: 200,
          friction: 22,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: motionDuration.short4,
          easing: motionEasing.standardDecelerate,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]).start();
    });
  };

  const closeDrawer = (afterClose?: () => void) => {
    if (isClosing.current) return;
    if (reducedMotion) {
      setVisible(false);
      afterClose?.();
      return;
    }
    isClosing.current = true;
    Animated.parallel([
      Animated.timing(slide, {
        toValue: -drawerWidth,
        duration: motionDuration.short4,
        easing: motionEasing.emphasizedAccelerate,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: motionDuration.short3,
        easing: motionEasing.standardAccelerate,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start(({ finished }) => {
      if (!finished) return;
      setVisible(false);
      isClosing.current = false;
      afterClose?.();
    });
  };

  return (
    <>
      <LiquidGlassIconButton
        icon="menu"
        size={40}
        iconSize={22}
        color={colors.onSurface}
        accessibilityLabel="Open navigation menu"
        onPress={openDrawer}
      />
      <Modal
        visible={visible}
        animationType="none"
        transparent
        statusBarTranslucent
        onRequestClose={() => closeDrawer()}
      >
        <View style={styles.drawerOverlay}>
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.drawerBackdrop, { opacity: backdropOpacity }]}
          />
          <Pressable
            accessibilityLabel="Close navigation menu"
            style={StyleSheet.absoluteFill}
            onPress={() => closeDrawer()}
          />
          <Animated.View
            style={[
              styles.drawerWrap,
              { width: drawerWidth, transform: [{ translateX: slide }] },
            ]}
          >
            <LiquidGlassSurface
              effect="regular"
              elevationLevel={3}
              borderRadius={radius.large}
              tintColor={colors.glassSurfaceElevated}
              style={styles.drawerGlass}
            >
              <SafeAreaView style={styles.drawerSafeArea} edges={["top", "bottom"]}>
                <View style={styles.drawerHeader}>
                  <BrandMark size={38} />
                  <View style={styles.drawerBrandCopy}>
                    <Text variant="titleMedium" style={styles.drawerBrandName}>
                      Pulse Club
                    </Text>
                    <Text variant="labelSmall" style={styles.drawerBrandCaption}>
                      Profile manager
                    </Text>
                  </View>
                  <LiquidGlassIconButton
                    icon="close"
                    size={34}
                    iconSize={18}
                    color={colors.onSurfaceVariant}
                    accessibilityLabel="Close navigation menu"
                    onPress={() => closeDrawer()}
                  />
                </View>

                <ScrollView
                  style={styles.drawerScroll}
                  contentContainerStyle={styles.drawerScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  <Text variant="labelSmall" style={styles.drawerSectionLabel}>
                    PROFILE MANAGER
                  </Text>
                  <LiquidGlassSurface
                    effect="clear"
                    borderRadius={radius.medium}
                    elevationLevel={1}
                    style={styles.profileCard}
                  >
                    <View style={styles.profileAvatar}>
                      {avatarUrl ? (
                        <Image source={{ uri: avatarUrl }} style={styles.profileAvatarImage} />
                      ) : (
                        <Text variant="titleMedium" style={styles.profileInitials}>
                          {initials || "A"}
                        </Text>
                      )}
                    </View>
                    <View style={styles.accountCopy}>
                      <Text variant="labelLarge" numberOfLines={1} style={styles.accountName}>
                        {profileName}
                      </Text>
                      <Text variant="bodySmall" numberOfLines={1} style={styles.accountEmail}>
                        {session?.user.email ?? "Owner account"}
                      </Text>
                    </View>
                  </LiquidGlassSurface>

                  <Text variant="labelSmall" style={styles.drawerSectionLabel}>
                    ACCOUNT
                  </Text>
                  <View style={styles.drawerItems}>
                    <MotionSpringPress
                      onPress={() => closeDrawer(() => router.push("/(tabs)/profile"))}
                      scaleTo={0.98}
                      shimmerColor={colors.glassShimmer}
                      shimmerRadius={radius.pill}
                    >
                      <LiquidGlassSurface
                        effect="clear"
                        interactive
                        borderRadius={radius.pill}
                        style={styles.drawerItem}
                      >
                        <View style={styles.drawerItemContent}>
                          <MaterialCommunityIcons
                            name="account-edit-outline"
                            size={21}
                            color={colors.onSurfaceVariant}
                          />
                          <Text variant="labelLarge" style={styles.drawerItemLabel}>
                            Manage profile
                          </Text>
                          <MaterialCommunityIcons
                            name="chevron-right"
                            size={20}
                            color={colors.onSurfaceVariant}
                          />
                        </View>
                      </LiquidGlassSurface>
                    </MotionSpringPress>

                    <MotionSpringPress
                      onPress={() =>
                        closeDrawer(() =>
                          showInformation(
                            "Manage accounts",
                            `Signed in as ${session?.user.email ?? "Owner account"}. To use a different account, sign out and sign in again.`,
                          ),
                        )
                      }
                      scaleTo={0.98}
                      shimmerColor={colors.glassShimmer}
                      shimmerRadius={radius.pill}
                    >
                      <LiquidGlassSurface
                        effect="clear"
                        interactive
                        borderRadius={radius.pill}
                        style={styles.drawerItem}
                      >
                        <View style={styles.drawerItemContent}>
                          <MaterialCommunityIcons
                            name="account-cog-outline"
                            size={21}
                            color={colors.onSurfaceVariant}
                          />
                          <Text variant="labelLarge" style={styles.drawerItemLabel}>
                            Manage accounts
                          </Text>
                          <MaterialCommunityIcons
                            name="chevron-right"
                            size={20}
                            color={colors.onSurfaceVariant}
                          />
                        </View>
                      </LiquidGlassSurface>
                    </MotionSpringPress>

                    <MotionSpringPress
                      onPress={() =>
                        closeDrawer(() =>
                          showInformation(
                            "Privacy",
                            "Gym membership and account data is stored in the Supabase project configured for this app. Contact your project administrator for questions about access or data handling.",
                          ),
                        )
                      }
                      scaleTo={0.98}
                      shimmerColor={colors.glassShimmer}
                      shimmerRadius={radius.pill}
                    >
                      <LiquidGlassSurface
                        effect="clear"
                        interactive
                        borderRadius={radius.pill}
                        style={styles.drawerItem}
                      >
                        <View style={styles.drawerItemContent}>
                          <MaterialCommunityIcons
                            name="shield-lock-outline"
                            size={21}
                            color={colors.onSurfaceVariant}
                          />
                          <Text variant="labelLarge" style={styles.drawerItemLabel}>
                            Privacy
                          </Text>
                          <MaterialCommunityIcons
                            name="chevron-right"
                            size={20}
                            color={colors.onSurfaceVariant}
                          />
                        </View>
                      </LiquidGlassSurface>
                    </MotionSpringPress>
                  </View>
                </ScrollView>

                <View style={styles.drawerBottom}>
                  <LiquidGlassButton
                    variant="danger"
                    icon="logout"
                    fullWidth
                    onPress={() => closeDrawer(confirmSignOut)}
                  >
                    Sign out
                  </LiquidGlassButton>
                </View>
              </SafeAreaView>
            </LiquidGlassSurface>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const SIDEBAR_COLLAPSED_STORAGE_KEY = "pulse-club-sidebar-collapsed";

export function WorkspaceSidebar() {
  const { colors, mode } = useAppTheme();
  const { session } = useAuth();
  const styles = useComponentStyles();
  const pathname = usePathname();
  const router = useRouter();
  const { isDesktop } = useResponsiveLayout();
  const confirmSignOut = useSignOutConfirm();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored === "true") setCollapsed(true);
      })
      .catch(() => {
        // Ignore storage errors and keep default expanded sidebar.
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      void AsyncStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next)).catch(() => {
        // Ignore storage write errors.
      });
      return next;
    });
  };

  const isMinimized = !isDesktop || collapsed;

  if (isMinimized) {
    return (
      <LiquidGlassSurface
        effect="regular"
        borderRadius={0}
        elevationLevel={2}
        style={styles.railGlass}
      >
        <SafeAreaView style={styles.rail} edges={["top", "bottom", "left"]}>
          <View style={styles.railBrand}>
            {isDesktop ? (
              <MotionSpringPress
                onPress={toggleCollapsed}
                scaleTo={0.92}
                hoverScale={1.06}
                shimmerColor="rgba(255,255,255,0.34)"
                shimmerRadius={Math.round(40 * 0.28)}
                accessibilityRole="button"
                accessibilityLabel="Maximize navigation bar"
              >
                <BrandMark size={40} />
              </MotionSpringPress>
            ) : (
              <BrandMark size={40} />
            )}
          </View>
          <LiquidGlassContainer spacing={12} style={styles.railItems}>
            {navigationItems.map((item) => {
              const active = isRouteActive(pathname, item.segment);
              return (
                <MotionSpringPress
                  key={item.segment}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={item.label}
                  scaleTo={0.93}
                  hoverScale={1.04}
                  onPress={() => router.replace(item.href)}
                  style={styles.railItem}
                >
                  <MotionActivePill
                    active={active}
                    backgroundColor={withAlpha(colors.primary, mode === "dark" ? 0.24 : 0.14)}
                    borderColor={withAlpha(colors.primary, mode === "dark" ? 0.42 : 0.28)}
                    style={styles.railIndicator}
                  >
                    <MaterialCommunityIcons
                      name={active ? item.activeIcon : item.icon}
                      size={22}
                      color={active ? colors.primary : colors.onSurfaceVariant}
                    />
                  </MotionActivePill>
                  <Text
                    variant="labelSmall"
                    numberOfLines={1}
                    style={[styles.railLabel, active && styles.railLabelActive]}
                  >
                    {item.label}
                  </Text>
                </MotionSpringPress>
              );
            })}
          </LiquidGlassContainer>
          <View style={styles.railBottom}>
            <LiquidGlassIconButton
              icon="account-edit-outline"
              size={38}
              iconSize={19}
              filled={isRouteActive(pathname, "profile")}
              color={isRouteActive(pathname, "profile") ? colors.onPrimary : colors.onSurfaceVariant}
              accessibilityLabel="Manage profile"
              onPress={() => router.push("/(tabs)/profile")}
            />
            <LiquidGlassIconButton
              icon="logout"
              size={38}
              iconSize={19}
              color={colors.error}
              accessibilityLabel="Sign out"
              onPress={confirmSignOut}
            />
          </View>
        </SafeAreaView>
      </LiquidGlassSurface>
    );
  }

  return (
    <LiquidGlassSurface
      effect="regular"
      borderRadius={0}
      elevationLevel={2}
      style={styles.sideNavGlass}
    >
      <SafeAreaView style={styles.sideNav} edges={["top", "bottom", "left"]}>
        <View style={styles.sideNavBrand}>
          <MotionSpringPress
            onPress={toggleCollapsed}
            scaleTo={0.92}
            hoverScale={1.06}
            shimmerColor="rgba(255,255,255,0.34)"
            shimmerRadius={Math.round(40 * 0.28)}
            accessibilityRole="button"
            accessibilityLabel="Minimize navigation bar"
          >
            <BrandMark size={40} />
          </MotionSpringPress>
          <View style={styles.drawerBrandCopy}>
            <Text variant="titleMedium" numberOfLines={1} style={styles.drawerBrandName}>
              Pulse Club
            </Text>
            <Text variant="labelSmall" numberOfLines={1} style={styles.drawerBrandCaption}>
              Admin Workspace
            </Text>
          </View>
        </View>

        <Text variant="labelSmall" style={styles.drawerSectionLabel}>
          WORKSPACE
        </Text>
        <LiquidGlassContainer spacing={8} style={styles.drawerItems}>
          {navigationItems.map((item) => {
            const active = isRouteActive(pathname, item.segment);
            return (
              <MotionSpringPress
                key={item.segment}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
                scaleTo={0.97}
                hoverScale={1.015}
                shimmerColor={colors.glassShimmer}
                shimmerRadius={radius.pill}
                onPress={() => router.replace(item.href)}
              >
                <LiquidGlassSurface
                  effect={active ? "regular" : "none"}
                  interactive
                  tintColor={
                    active
                      ? withAlpha(colors.primary, mode === "dark" ? 0.24 : 0.12)
                      : undefined
                  }
                  borderRadius={radius.pill}
                  elevationLevel={1}
                  style={[
                    styles.drawerItem,
                    active && {
                      borderColor: withAlpha(colors.primary, mode === "dark" ? 0.45 : 0.26),
                      ...(Platform.OS === "web"
                        ? { borderTopColor: withAlpha(colors.primary, mode === "dark" ? 0.6 : 0.36) }
                        : undefined),
                    },
                  ]}
                >
                  <View style={styles.drawerItemContent}>
                    <MaterialCommunityIcons
                      name={active ? item.activeIcon : item.icon}
                      size={21}
                      color={active ? colors.primary : colors.onSurfaceVariant}
                    />
                    <Text
                      variant="labelLarge"
                      style={[styles.drawerItemLabel, active && styles.drawerItemLabelActive]}
                    >
                      {item.label}
                    </Text>
                  </View>
                </LiquidGlassSurface>
              </MotionSpringPress>
            );
          })}
        </LiquidGlassContainer>

        <View style={styles.sideNavBottom}>
          <Divider style={styles.drawerDivider} />
          <MotionSpringPress
            onPress={() => router.push("/(tabs)/profile")}
            scaleTo={0.98}
            shimmerColor={colors.glassShimmer}
            shimmerRadius={radius.pill}
          >
            <LiquidGlassSurface
              effect="clear"
              interactive
              borderRadius={radius.pill}
              style={styles.drawerItem}
            >
              <View style={styles.drawerItemContent}>
                <MaterialCommunityIcons
                  name="account-edit-outline"
                  size={21}
                  color={colors.onSurfaceVariant}
                />
                <Text variant="labelLarge" style={styles.drawerItemLabel}>
                  Manage profile
                </Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={19}
                  color={colors.onSurfaceVariant}
                />
              </View>
            </LiquidGlassSurface>
          </MotionSpringPress>

          <LiquidGlassSurface
            effect="clear"
            borderRadius={radius.medium}
            elevationLevel={1}
            style={styles.accountCard}
          >
            <View style={styles.accountAvatar}>
              <MaterialCommunityIcons
                name="shield-account-outline"
                size={19}
                color={colors.primary}
              />
            </View>
            <View style={styles.accountCopy}>
              <Text variant="labelMedium" numberOfLines={1} style={styles.accountName}>
                Gym Administrator
              </Text>
              <Text variant="bodySmall" numberOfLines={1} style={styles.accountEmail}>
                {session?.user.email ?? "Owner account"}
              </Text>
            </View>
            <LiquidGlassIconButton
              icon="logout"
              size={34}
              iconSize={17}
              color={colors.error}
              accessibilityLabel="Sign out"
              onPress={confirmSignOut}
            />
          </LiquidGlassSurface>
        </View>
      </SafeAreaView>
    </LiquidGlassSurface>
  );
}

/**
 * Individual iOS Tab Bar Item with symbol spring pop animation when selected.
 */
function MobileTabItem({
  item,
  active,
  onPress,
}: {
  item: (typeof navigationItems)[number];
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const styles = useComponentStyles();
  const reducedMotion = useReducedMotion();
  const iconScale = useRef(new Animated.Value(1)).current;
  const wasActive = useRef(active);

  useEffect(() => {
    if (active && !wasActive.current && !reducedMotion) {
      iconScale.setValue(0.84);
      Animated.spring(iconScale, {
        toValue: 1,
        tension: 280,
        friction: 14,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
    wasActive.current = active;
  }, [active, iconScale, reducedMotion]);

  return (
    <MotionSpringPress
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={item.label}
      scaleTo={0.9}
      hoverScale={1.04}
      onPress={onPress}
      style={styles.bottomTab}
    >
      <Animated.View style={{ transform: [{ scale: iconScale }] }}>
        <MaterialCommunityIcons
          name={active ? item.activeIcon : item.icon}
          size={22}
          color={active ? colors.primary : colors.onSurfaceVariant}
        />
      </Animated.View>
      <Text
        variant="labelSmall"
        numberOfLines={1}
        style={[styles.bottomLabel, active && styles.bottomLabelActive]}
      >
        {item.label}
      </Text>
    </MotionSpringPress>
  );
}

/**
 * Floating iOS 26-style Liquid Glass Mobile Navigation Bar:
 * - Translucent pill capsule with live page blur underneath
 * - Single fluid sliding glass lens that glides with spring physics & liquid stretch
 *   between active tabs just like native iOS apps
 */
export function MobileBottomBar() {
  const { colors, mode } = useAppTheme();
  const styles = useComponentStyles();
  const pathname = usePathname();
  const router = useRouter();
  const { isMobile } = useResponsiveLayout();
  const reducedMotion = useReducedMotion();

  const [trackWidth, setTrackWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    navigationItems.findIndex((item) => isRouteActive(pathname, item.segment)),
  );
  const tabWidth = trackWidth > 0 ? trackWidth / navigationItems.length : 0;

  const indicatorX = useRef(new Animated.Value(0)).current;
  const stretchX = useRef(new Animated.Value(1)).current;
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (tabWidth <= 0) return;
    const targetX = activeIndex * tabWidth;

    if (!hasInitialized.current || reducedMotion) {
      hasInitialized.current = true;
      indicatorX.setValue(targetX);
      stretchX.setValue(1);
      return;
    }

    Animated.parallel([
      Animated.spring(indicatorX, {
        toValue: targetX,
        tension: 210,
        friction: 19,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.sequence([
        Animated.timing(stretchX, {
          toValue: 1.16,
          duration: 110,
          easing: motionEasing.standardDecelerate,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.spring(stretchX, {
          toValue: 1,
          tension: 240,
          friction: 15,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    ]).start();
  }, [activeIndex, indicatorX, reducedMotion, stretchX, tabWidth]);

  if (!isMobile) return null;

  return (
    <SafeAreaView pointerEvents="box-none" style={styles.bottomBarSafe} edges={["bottom"]}>
      <View pointerEvents="box-none" style={styles.bottomBarFloatWrap}>
        <LiquidGlassSurface
          effect="regular"
          interactive
          useNativeBlur
          blurScope="page"
          elevationLevel={3}
          borderRadius={radius.pill}
          blurIntensity={64}
          tintColor={
            mode === "dark"
              ? colors.glassSurfaceElevated
              : "rgba(255, 255, 255, 0.78)"
          }
          style={styles.bottomBar}
        >
          <View
            style={styles.bottomBarTrack}
            onLayout={(event) => {
              const nextWidth = event.nativeEvent.layout.width;
              if (Math.abs(nextWidth - trackWidth) > 1) {
                setTrackWidth(nextWidth);
              }
            }}
          >
            {/* Sliding iOS Liquid Glass Active Lens */}
            {tabWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.slidingGlassPill,
                  {
                    width: tabWidth,
                    backgroundColor:
                      mode === "dark"
                        ? withAlpha(colors.primary, 0.18)
                        : "rgba(255, 255, 255, 0.94)",
                    borderColor:
                      mode === "dark"
                        ? withAlpha(colors.primary, 0.36)
                        : "rgba(0, 122, 255, 0.16)",
                    ...(Platform.OS === "web"
                      ? {
                          borderTopColor:
                            mode === "dark"
                              ? withAlpha(colors.primary, 0.5)
                              : "rgba(255, 255, 255, 1)",
                        }
                      : undefined),
                    ...(glassElevation(mode, 1) as ViewStyle),
                    transform: [{ translateX: indicatorX }, { scaleX: stretchX }],
                  },
                ]}
              >
                {Platform.OS === "web" ? (
                  <LinearGradient
                    pointerEvents="none"
                    colors={
                      mode === "dark"
                        ? [withAlpha(colors.primary, 0.24), withAlpha(colors.primary, 0.08)]
                        : [withAlpha(colors.primary, 0.10), withAlpha(colors.primary, 0.04)]
                    }
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
              </Animated.View>
            ) : null}

            <LiquidGlassContainer spacing={8} style={styles.bottomBarInner}>
              {navigationItems.map((item, idx) => (
                <MobileTabItem
                  key={item.segment}
                  item={item}
                  active={idx === activeIndex}
                  onPress={() => router.replace(item.href)}
                />
              ))}
            </LiquidGlassContainer>
          </View>
        </LiquidGlassSurface>
      </View>
    </SafeAreaView>
  );
}

export function IconButton({
  name,
  onPress,
  filled = false,
}: {
  name: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress?: () => void;
  filled?: boolean;
}) {
  return (
    <LiquidGlassIconButton
      icon={name}
      filled={filled}
      accessibilityLabel={name.replace(/-/g, " ")}
      onPress={onPress}
    />
  );
}

export function Panel({
  children,
  style,
  tonal = false,
  interactive = false,
  tintColor,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tonal?: boolean;
  interactive?: boolean;
  tintColor?: string;
}) {
  const styles = useComponentStyles();

  return (
    <LiquidGlassSurface
      effect={tonal ? "clear" : "regular"}
      interactive={interactive}
      elevationLevel={tonal ? 1 : 2}
      borderRadius={radius.card}
      tintColor={tintColor}
      style={[styles.panel, style]}
    >
      {children}
    </LiquidGlassSurface>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
  style,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  tone?: "primary" | "secondary" | "tertiary" | "warning" | "success";
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, mode } = useAppTheme();
  const styles = useComponentStyles();
  const { isMobile } = useResponsiveLayout();

  const toneMap = {
    primary: {
      bg: withAlpha(colors.primary, mode === "dark" ? 0.22 : 0.12),
      fg: colors.primary,
      border: withAlpha(colors.primary, 0.25),
    },
    secondary: {
      bg: withAlpha(colors.secondary, mode === "dark" ? 0.22 : 0.12),
      fg: colors.secondary,
      border: withAlpha(colors.secondary, 0.25),
    },
    tertiary: {
      bg: withAlpha(colors.tertiary, mode === "dark" ? 0.22 : 0.12),
      fg: colors.tertiary,
      border: withAlpha(colors.tertiary, 0.25),
    },
    warning: {
      bg: withAlpha(colors.warning, mode === "dark" ? 0.22 : 0.14),
      fg: colors.warning,
      border: withAlpha(colors.warning, 0.25),
    },
    success: {
      bg: withAlpha(colors.success, mode === "dark" ? 0.22 : 0.12),
      fg: colors.success,
      border: withAlpha(colors.success, 0.25),
    },
  }[tone];

  return (
    <Panel style={[styles.metricCard, isMobile && styles.metricCardMobile, style]}>
      <View style={styles.metricTop}>
        <Text
          variant="labelMedium"
          style={styles.metricLabel}
          numberOfLines={isMobile ? 2 : 1}
        >
          {label}
        </Text>
        <View
          style={[
            styles.metricIconBox,
            isMobile && styles.metricIconBoxMobile,
            { backgroundColor: toneMap.bg, borderColor: toneMap.border },
          ]}
        >
          <MaterialCommunityIcons name={icon} size={isMobile ? 16 : 18} color={toneMap.fg} />
        </View>
      </View>
      <Text variant={isMobile ? "headlineMedium" : "headlineLarge"} style={styles.metricValue}>
        {value}
      </Text>
      {hint ? (
        <Text variant="bodySmall" style={styles.metricHint} numberOfLines={2}>
          {hint}
        </Text>
      ) : null}
    </Panel>
  );
}

export function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const { colors } = useAppTheme();
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);

  return (
    <View style={commonStyles.sectionHeading}>
      <Text variant="titleMedium" style={commonStyles.sectionTitle}>
        {title}
      </Text>
      {action ? (
        onAction ? (
          <LiquidGlassButton
            variant="ghost"
            size="small"
            trailingIcon="chevron-right"
            onPress={onAction}
          >
            {action}
          </LiquidGlassButton>
        ) : (
          <Text style={commonStyles.sectionAction}>{action}</Text>
        )
      ) : null}
    </View>
  );
}

function contrastColor(background: string) {
  const hex = /^#?([\da-f]{6})$/i.exec(background)?.[1];
  if (!hex) return "#FFFFFF";

  const channels = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const luminance = channels
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
  return luminance > 0.179 ? "#000000" : "#FFFFFF";
}

export function Avatar({
  initials,
  color,
  size = 40,
}: {
  initials: string;
  color: string;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1.5,
        borderColor: "rgba(255,255,255,0.4)",
      }}
    >
      <Text
        style={{
          color: contrastColor(color),
          fontFamily: fontFamilies.medium,
          fontWeight: "600",
          fontSize: Math.round(size * 0.36),
          letterSpacing: 0.2,
        }}
      >
        {initials}
      </Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: MemberStatus }) {
  const { colors, mode } = useAppTheme();
  const tone =
    status === "Active"
      ? {
          fg: mode === "dark" ? colors.success : colors.onSuccessContainer,
          bg: withAlpha(colors.success, mode === "dark" ? 0.2 : 0.13),
          border: withAlpha(colors.success, 0.32),
          dot: colors.success,
        }
      : status === "Due soon"
        ? {
            fg: mode === "dark" ? colors.warning : colors.onWarningContainer,
            bg: withAlpha(colors.warning, mode === "dark" ? 0.2 : 0.14),
            border: withAlpha(colors.warning, 0.32),
            dot: colors.warning,
          }
        : {
            fg: mode === "dark" ? colors.error : colors.onErrorContainer,
            bg: withAlpha(colors.error, mode === "dark" ? 0.2 : 0.13),
            border: withAlpha(colors.error, 0.32),
            dot: colors.error,
          };

  return (
    <View
      style={[
        staticStyles.statusBadge,
        { backgroundColor: tone.bg, borderColor: tone.border },
      ]}
    >
      <View style={[staticStyles.statusDot, { backgroundColor: tone.dot }]} />
      <Text variant="labelSmall" style={{ color: tone.fg, fontFamily: fontFamilies.medium, fontWeight: "600" }}>
        {status}
      </Text>
    </View>
  );
}

export function SearchField({
  value,
  onChangeText,
  placeholder = "Search members by name, email, or plan",
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
}) {
  const { colors } = useAppTheme();
  const styles = useComponentStyles();

  return (
    <LiquidGlassSurface
      effect="regular"
      interactive
      borderRadius={radius.pill}
      elevationLevel={1}
      style={styles.searchShell}
    >
      <View style={styles.searchRow}>
        <MaterialCommunityIcons
          name="magnify"
          size={19}
          color={colors.onSurfaceVariant}
        />
        <NativeTextInput
          accessibilityLabel={placeholder}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.onSurfaceVariant}
          style={[
            styles.searchTextInput,
            Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as ViewStyle) : undefined,
          ]}
        />
        {value.length > 0 ? (
          <LiquidGlassIconButton
            icon="close"
            size={26}
            iconSize={14}
            color={colors.onSurfaceVariant}
            accessibilityLabel="Clear search"
            onPress={() => onChangeText("")}
          />
        ) : null}
      </View>
    </LiquidGlassSurface>
  );
}

export function MemberRow({
  member,
  trailing,
  onPress,
  showEmail = false,
  noBorder = false,
}: {
  member: Member;
  trailing?: ReactNode;
  onPress?: () => void;
  showEmail?: boolean;
  noBorder?: boolean;
}) {
  const { colors } = useAppTheme();
  const styles = useComponentStyles();

  const inner = (
    <View style={[styles.memberRowInner, noBorder && styles.memberRowNoBorder]}>
      <Avatar initials={member.initials} color={member.color} size={40} />
      <View style={styles.memberInfo}>
        <Text variant="titleSmall" numberOfLines={1} style={styles.memberName}>
          {member.name}
        </Text>
        <Text variant="bodySmall" numberOfLines={1} style={styles.memberMeta}>
          {showEmail ? member.email : `${member.plan} · ${member.lastVisit}`}
        </Text>
      </View>
      {trailing}
    </View>
  );

  if (onPress) {
    return (
      <MotionSpringPress
        accessibilityRole="button"
        onPress={onPress}
        scaleTo={0.985}
        hoverScale={1.005}
        shimmerColor={colors.glassShimmer}
        shimmerRadius={radius.medium}
      >
        {inner}
      </MotionSpringPress>
    );
  }

  return inner;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  tone = "neutral",
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: "neutral" | "error";
}) {
  const { colors, mode } = useAppTheme();
  const styles = useComponentStyles();
  const iconBg =
    tone === "error"
      ? withAlpha(colors.error, mode === "dark" ? 0.24 : 0.12)
      : withAlpha(colors.primary, mode === "dark" ? 0.2 : 0.1);
  const iconFg = tone === "error" ? colors.error : colors.primary;

  return (
    <View style={styles.emptyState}>
      <LiquidGlassSurface
        effect="clear"
        borderRadius={30}
        tintColor={iconBg}
        style={styles.emptyIconCircle}
      >
        <MaterialCommunityIcons name={icon} size={26} color={iconFg} />
      </LiquidGlassSurface>
      <Text variant="titleMedium" style={styles.emptyTitle}>
        {title}
      </Text>
      <Text variant="bodyMedium" style={styles.emptyDescription}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <View style={styles.emptyAction}>
          <LiquidGlassButton variant="tinted" onPress={onAction}>
            {actionLabel}
          </LiquidGlassButton>
        </View>
      ) : null}
    </View>
  );
}

const staticStyles = StyleSheet.create({
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

function useComponentStyles() {
  const { colors, mode } = useAppTheme();
  return useMemo(() => createStyles(colors, mode), [colors, mode]);
}

const createStyles = (palette: Palette, mode: ThemeMode) =>
  StyleSheet.create({
    header: {
      gap: 6,
      paddingBottom: 4,
    },
    headerWide: {
      gap: 8,
      paddingBottom: 8,
    },
    headerTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    headerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    headerTitles: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    headerAction: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    pageTitle: {
      color: palette.onSurface,
      fontFamily: fontFamilies.bold,
      fontWeight: "700",
    },
    subtitle: {
      color: palette.onSurfaceVariant,
      marginTop: 2,
    },
    subtitleMobile: {
      color: palette.onSurfaceVariant,
      paddingHorizontal: 4,
    },
    // Drawer & Modal
    drawerOverlay: {
      flex: 1,
    },
    drawerBackdrop: {
      backgroundColor: mode === "dark" ? "rgba(0, 0, 0, 0.65)" : "rgba(0, 0, 0, 0.28)",
      ...webBackdropBlur(10),
    },
    drawerWrap: {
      position: "absolute",
      top: 8,
      bottom: 8,
      left: 8,
    },
    drawerGlass: {
      flex: 1,
    },
    drawerSafeArea: {
      flex: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    drawerScroll: {
      flex: 1,
    },
    drawerScrollContent: {
      paddingBottom: 12,
    },
    drawerHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 6,
      paddingTop: 4,
      paddingBottom: 18,
    },
    drawerBrandCopy: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    drawerBrandName: {
      color: palette.onSurface,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    drawerBrandCaption: {
      color: palette.onSurfaceVariant,
    },
    drawerSectionLabel: {
      color: palette.onSurfaceVariant,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 8,
      letterSpacing: 0.6,
    },
    drawerItems: {
      gap: 8,
    },
    drawerItem: {
      height: 48,
      justifyContent: "center",
    },
    drawerItemContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 16,
    },
    drawerItemLabel: {
      flex: 1,
      color: palette.onSurface,
    },
    drawerItemLabelActive: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    drawerDivider: {
      marginVertical: 14,
      marginHorizontal: 8,
      backgroundColor: palette.outlineVariant,
    },
    drawerBottom: {
      marginTop: "auto",
      gap: 10,
      paddingTop: 12,
    },
    accountCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 10,
    },
    accountAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: withAlpha(palette.primary, mode === "dark" ? 0.24 : 0.14),
      alignItems: "center",
      justifyContent: "center",
    },
    accountCopy: {
      flex: 1,
      minWidth: 0,
    },
    accountName: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    accountEmail: {
      color: palette.onSurfaceVariant,
      fontSize: 11,
    },
    profileCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      marginBottom: 4,
    },
    profileAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      overflow: "hidden",
      backgroundColor: withAlpha(palette.primary, mode === "dark" ? 0.26 : 0.14),
      alignItems: "center",
      justifyContent: "center",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: withAlpha(palette.primary, 0.35),
    },
    profileAvatarImage: {
      width: "100%",
      height: "100%",
    },
    profileInitials: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    // Persistent Desktop Drawer
    sideNavGlass: {
      width: 268,
      flexShrink: 0,
      borderLeftWidth: 0,
      borderTopWidth: 0,
      borderBottomWidth: 0,
    },
    sideNav: {
      flex: 1,
      paddingHorizontal: 14,
      paddingVertical: 18,
    },
    sideNavBrand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 10,
      marginBottom: 22,
    },
    sideNavBottom: {
      marginTop: "auto",
      gap: 10,
      paddingTop: 12,
    },
    // Tablet & Minimized Desktop Navigation Rail
    railGlass: {
      width: 86,
      flexShrink: 0,
      borderLeftWidth: 0,
      borderTopWidth: 0,
      borderBottomWidth: 0,
    },
    rail: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 16,
    },
    railBrand: {
      alignItems: "center",
      marginBottom: 24,
    },
    railItems: {
      gap: 14,
      width: "100%",
      alignItems: "center",
    },
    railItem: {
      alignItems: "center",
      gap: 4,
      width: "100%",
    },
    railIndicator: {
      width: 56,
      height: 34,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    railLabel: {
      color: palette.onSurfaceVariant,
      fontSize: 11,
    },
    railLabelActive: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    railBottom: {
      marginTop: "auto",
      alignItems: "center",
      gap: 8,
    },
    // Floating iOS Mobile Bottom Bar
    bottomBarSafe: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "transparent",
    },
    bottomBarFloatWrap: {
      paddingHorizontal: 16,
      paddingBottom: 10,
    },
    bottomBar: {
      height: 64,
      justifyContent: "center",
    },
    bottomBarTrack: {
      flex: 1,
      margin: 5,
      position: "relative",
      justifyContent: "center",
    },
    slidingGlassPill: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      borderRadius: radius.pill,
      borderWidth: StyleSheet.hairlineWidth,
      overflow: "hidden",
    },
    bottomBarInner: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
    },
    bottomTab: {
      flex: 1,
      height: "100%",
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    bottomLabel: {
      color: palette.onSurfaceVariant,
      fontSize: 10.5,
      letterSpacing: 0.1,
    },
    bottomLabelActive: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    // Panels & Cards
    panel: {
      padding: 18,
    },
    metricCard: {
      padding: 18,
      gap: 8,
      justifyContent: "space-between",
    },
    metricCardMobile: {
      padding: 14,
      gap: 6,
    },
    metricTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    metricLabel: {
      color: palette.onSurfaceVariant,
      flex: 1,
      minWidth: 0,
    },
    metricIconBox: {
      width: 36,
      height: 36,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    metricIconBoxMobile: {
      width: 32,
      height: 32,
      borderRadius: 10,
    },
    metricValue: {
      color: palette.onSurface,
      fontFamily: fontFamilies.bold,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    metricHint: {
      color: palette.onSurfaceVariant,
    },
    // Searchbar
    searchShell: {
      height: 46,
      justifyContent: "center",
    },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      height: "100%",
    },
    searchTextInput: {
      flex: 1,
      color: palette.onSurface,
      fontFamily: fontFamilies.regular,
      fontSize: 15,
      paddingVertical: 0,
    },
    // Member Row
    memberRowInner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      borderBottomColor: palette.outlineVariant,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    memberRowNoBorder: {
      borderBottomWidth: 0,
    },
    memberInfo: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    memberName: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    memberMeta: {
      color: palette.onSurfaceVariant,
    },
    // Empty State
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 32,
      paddingHorizontal: 20,
      gap: 8,
    },
    emptyIconCircle: {
      width: 60,
      height: 60,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    emptyTitle: {
      color: palette.onSurface,
      textAlign: "center",
      fontWeight: "600",
    },
    emptyDescription: {
      color: palette.onSurfaceVariant,
      textAlign: "center",
      maxWidth: 320,
    },
    emptyAction: {
      marginTop: 8,
    },
  });
