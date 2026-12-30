import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import { PropsWithChildren, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Divider, Text } from "react-native-paper";
import { useAuth } from "./auth";
import { BrandMark, useResponsiveLayout } from "./components";
import { LiquidGlassCanvas, LiquidGlassContainer, LiquidGlassIconButton, LiquidGlassSurface } from "./liquid-glass";
import { MotionActivePill, MotionSpringPress, useReducedMotion } from "./motion";
import { fontFamilies, Palette, radius, webBackdropBlur, withAlpha } from "./theme";
import { useAppTheme } from "./theme-context";

type MemberTabItem = {
  label: string;
  href: Href;
  match: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  activeIcon: keyof typeof MaterialCommunityIcons.glyphMap;
  replace?: boolean;
};

const MEMBER_TABS: MemberTabItem[] = [
  {
    label: "Home",
    href: "/customer/portal",
    match: "/customer/portal",
    icon: "home-outline",
    activeIcon: "home",
    replace: true,
  },
  {
    label: "Workouts",
    href: "/customer/community",
    match: "/customer/community",
    icon: "dumbbell",
    activeIcon: "dumbbell",
    replace: true,
  },
  {
    label: "Profile",
    href: "/customer/profile",
    match: "/customer/profile",
    icon: "account-circle-outline",
    activeIcon: "account-circle",
    replace: true,
  },
  {
    label: "Plans",
    href: "/customer",
    match: "/customer",
    icon: "layers-outline",
    activeIcon: "layers",
    replace: false,
  },
];

const MEMBER_SIDEBAR_STORAGE_KEY = "pulse-club-member-sidebar-collapsed";

function isMemberRouteActive(pathname: string, match: string) {
  if (match === "/customer") return pathname === "/customer" || pathname === "/customer/index";
  return pathname === match;
}

function useMemberSignOut() {
  const router = useRouter();
  const { signOut } = useAuth();

  return () => {
    const runSignOut = () => {
      void signOut()
        .then(() => router.replace("/customer"))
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
      if (window.confirm("Sign out of your Pulse Club account?")) runSignOut();
      return;
    }

    Alert.alert("Sign out", "Sign out of your Pulse Club account?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: runSignOut },
    ]);
  };
}

function MemberSidebar() {
  const { colors } = useAppTheme();
  const { session } = useAuth();
  const styles = useMemberShellStyles();
  const pathname = usePathname();
  const router = useRouter();
  const { isDesktop } = useResponsiveLayout();
  const confirmSignOut = useMemberSignOut();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(MEMBER_SIDEBAR_STORAGE_KEY)
      .then((stored) => {
        if (active && stored === "true") setCollapsed(true);
      })
      .catch(() => {
        // Ignore storage read errors.
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      void AsyncStorage.setItem(MEMBER_SIDEBAR_STORAGE_KEY, String(next)).catch(() => {
        // Ignore storage write errors.
      });
      return next;
    });
  };

  const navigateTab = (item: MemberTabItem) => {
    if (item.replace) router.replace(item.href);
    else router.push(item.href);
  };

  const isMinimized = !isDesktop || collapsed;

  if (isMinimized) {
    return (
      <View
        style={[
          styles.railShell,
          { backgroundColor: colors.surfaceContainerLow, borderRightColor: colors.outlineVariant },
        ]}
      >
        <SafeAreaView style={styles.rail} edges={["top", "bottom", "left"]}>
          <View style={styles.railBrand}>
            {isDesktop ? (
              <MotionSpringPress
                onPress={toggleCollapsed}
                scaleTo={0.94}
                hoverScale={1.04}
                accessibilityRole="button"
                accessibilityLabel="Expand member navigation"
              >
                <BrandMark size={38} />
              </MotionSpringPress>
            ) : (
              <BrandMark size={38} />
            )}
          </View>

          <LiquidGlassContainer spacing={10} style={styles.railItems}>
            {MEMBER_TABS.map((item) => {
              const active = isMemberRouteActive(pathname, item.match);
              return (
                <MotionSpringPress
                  key={item.match}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={item.label}
                  scaleTo={0.94}
                  hoverScale={1.03}
                  onPress={() => navigateTab(item)}
                  style={styles.railItem}
                >
                  <MotionActivePill
                    active={active}
                    backgroundColor={withAlpha(colors.onPrimaryContainer, 0.16)}
                    borderColor={withAlpha(colors.onPrimaryContainer, 0.38)}
                    style={styles.railIndicator}
                  >
                    <MaterialCommunityIcons
                      name={active ? item.activeIcon : item.icon}
                      size={21}
                      color={active ? colors.onPrimaryContainer : colors.onSurfaceVariant}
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
              icon="logout"
              size={36}
              iconSize={18}
              color={colors.error}
              accessibilityLabel="Sign out"
              onPress={confirmSignOut}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.sideNavShell,
        { backgroundColor: colors.surfaceContainerLow, borderRightColor: colors.outlineVariant },
      ]}
    >
      <SafeAreaView style={styles.sideNav} edges={["top", "bottom", "left"]}>
        <View style={styles.sideNavBrand}>
          <MotionSpringPress
            onPress={toggleCollapsed}
            scaleTo={0.94}
            hoverScale={1.04}
            accessibilityRole="button"
            accessibilityLabel="Minimize member navigation"
          >
            <BrandMark size={38} />
          </MotionSpringPress>
          <View style={styles.brandCopy}>
            <Text variant="titleMedium" numberOfLines={1} style={styles.brandTitle}>
              Pulse Club
            </Text>
            <Text variant="labelSmall" numberOfLines={1} style={styles.brandSub}>
              Member app
            </Text>
          </View>
        </View>

        <Text variant="labelSmall" style={styles.sectionLabel}>
          Member space
        </Text>
        <View style={styles.navList}>
          {MEMBER_TABS.map((item) => {
            const active = isMemberRouteActive(pathname, item.match);
            return (
              <MotionSpringPress
                key={item.match}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
                scaleTo={0.98}
                hoverScale={1.01}
                onPress={() => navigateTab(item)}
              >
                <View style={[styles.navRow, active && styles.navRowActive]}>
                  <MaterialCommunityIcons
                    name={active ? item.activeIcon : item.icon}
                    size={20}
                    color={active ? colors.onPrimaryContainer : colors.onSurfaceVariant}
                  />
                  <Text style={[styles.navRowLabel, active && styles.navRowLabelActive]}>
                    {item.label}
                  </Text>
                </View>
              </MotionSpringPress>
            );
          })}
        </View>

        <View style={styles.sideNavBottom}>
          <Divider style={styles.divider} />
          <View style={styles.accountCard}>
            <View style={styles.accountAvatar}>
              <MaterialCommunityIcons name="account-outline" size={18} color={colors.onPrimaryContainer} />
            </View>
            <View style={styles.accountCopy}>
              <Text numberOfLines={1} style={styles.accountName}>
                {session?.user.email?.split("@")[0] ?? "Member"}
              </Text>
              <Text numberOfLines={1} style={styles.accountEmail}>
                {session?.user.email ?? "Signed in"}
              </Text>
            </View>
            <LiquidGlassIconButton
              icon="logout"
              size={34}
              iconSize={16}
              color={colors.error}
              accessibilityLabel="Sign out"
              onPress={confirmSignOut}
            />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

function MemberMobileTabItem({
  item,
  active,
  onPress,
}: {
  item: MemberTabItem;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const styles = useMemberShellStyles();
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const wasActive = useRef(active);

  useEffect(() => {
    if (active && !wasActive.current && !reducedMotion) {
      scale.setValue(0.86);
      Animated.spring(scale, {
        toValue: 1,
        tension: 260,
        friction: 16,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
    wasActive.current = active;
  }, [active, reducedMotion, scale]);

  return (
    <MotionSpringPress
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={item.label}
      scaleTo={0.94}
      onPress={onPress}
      style={[styles.bottomTab, active && styles.bottomTabActive]}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <MaterialCommunityIcons
          name={active ? item.activeIcon : item.icon}
          size={21}
          color={active ? colors.onPrimaryContainer : colors.onSurfaceVariant}
        />
      </Animated.View>
      <Text
        numberOfLines={1}
        style={[styles.bottomLabel, active && styles.bottomLabelActive]}
      >
        {item.label}
      </Text>
    </MotionSpringPress>
  );
}

function MemberBottomBar() {
  const { colors } = useAppTheme();
  const styles = useMemberShellStyles();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <SafeAreaView
      edges={["bottom"]}
      style={[
        styles.bottomBarSafe,
        {
          backgroundColor: "rgba(255, 255, 255, 0.9)",
          borderTopColor: colors.outlineVariant,
          ...(webBackdropBlur(20, 180, 1) as Record<string, unknown>),
        },
      ]}
    >
      <View style={styles.bottomBar} accessibilityRole="tablist">
        {MEMBER_TABS.map((item) => {
          const active = isMemberRouteActive(pathname, item.match);
          return (
            <MemberMobileTabItem
              key={item.match}
              item={item}
              active={active}
              onPress={() => {
                if (item.replace) router.replace(item.href);
                else router.push(item.href);
              }}
            />
          );
        })}
      </View>
    </SafeAreaView>
  );
}

/**
 * Authenticated Member App Shell:
 * Replaces the marketing website chrome with an Apple-styled App workspace
 * (persistent sidebar on desktop/tablet, frosted tab bar on mobile).
 */
export function MemberAppShell({
  eyebrow,
  title,
  subtitle,
  action,
  maxWidth = 1040,
  children,
}: PropsWithChildren<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  maxWidth?: number;
}>) {
  const { colors } = useAppTheme();
  const styles = useMemberShellStyles();
  const { isWide } = useResponsiveLayout();
  const confirmSignOut = useMemberSignOut();

  return (
    <LiquidGlassCanvas overlay={!isWide ? <MemberBottomBar /> : null}>
      <View style={[styles.root, isWide && styles.rootWide]}>
        {isWide ? <MemberSidebar /> : null}

        <SafeAreaView style={styles.mainSafe} edges={["top"]}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              isWide && styles.scrollContentWide,
              { maxWidth },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.appHeader}>
              <View style={styles.appHeaderLeft}>
                {!isWide ? <BrandMark size={34} /> : null}
                <View style={styles.appHeaderCopy}>
                  {eyebrow ? (
                    <Text numberOfLines={1} style={styles.appEyebrow}>
                      {eyebrow}
                    </Text>
                  ) : null}
                  <Text
                    numberOfLines={1}
                    style={[styles.appTitle, isWide && styles.appTitleWide]}
                  >
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text style={styles.appSubtitle}>{subtitle}</Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.appHeaderActions}>
                {action}
                {!isWide ? (
                  <LiquidGlassIconButton
                    icon="logout"
                    size={36}
                    iconSize={17}
                    color={colors.error}
                    accessibilityLabel="Sign out"
                    onPress={confirmSignOut}
                  />
                ) : null}
              </View>
            </View>

            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    </LiquidGlassCanvas>
  );
}

function useMemberShellStyles() {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      flexDirection: "column",
    },
    rootWide: {
      flexDirection: "row",
    },
    mainSafe: {
      flex: 1,
      minWidth: 0,
    },
    scrollContent: {
      width: "100%",
      alignSelf: "center",
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 112,
      gap: 18,
    },
    scrollContentWide: {
      paddingHorizontal: 32,
      paddingTop: 28,
      paddingBottom: 48,
      gap: 22,
    },
    appHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
      paddingBottom: 6,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: palette.outlineVariant,
    },
    appHeaderLeft: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    appHeaderCopy: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    appEyebrow: {
      color: palette.onPrimaryContainer,
      fontFamily: fontFamilies.medium,
      fontSize: 12,
      fontWeight: "600",
    },
    appTitle: {
      color: palette.onSurface,
      fontFamily: fontFamilies.bold,
      fontSize: 26,
      lineHeight: 30,
      letterSpacing: -0.5,
      fontWeight: "700",
    },
    appTitleWide: {
      fontSize: 34,
      lineHeight: 38,
      letterSpacing: -0.8,
    },
    appSubtitle: {
      color: palette.onSurfaceVariant,
      fontFamily: fontFamilies.regular,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 2,
    },
    appHeaderActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    // Expanded Sidebar
    sideNavShell: {
      width: 248,
      flexShrink: 0,
      borderRightWidth: StyleSheet.hairlineWidth,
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
      paddingHorizontal: 8,
      marginBottom: 22,
    },
    brandCopy: {
      flex: 1,
      minWidth: 0,
    },
    brandTitle: {
      color: palette.onSurface,
      fontFamily: fontFamilies.bold,
      fontWeight: "700",
    },
    brandSub: {
      color: palette.onSurfaceVariant,
    },
    sectionLabel: {
      color: palette.onSurfaceVariant,
      paddingHorizontal: 10,
      paddingBottom: 8,
    },
    navList: {
      gap: 6,
    },
    navRow: {
      height: 44,
      borderRadius: radius.control,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 12,
    },
    navRowActive: {
      backgroundColor: withAlpha(palette.onPrimaryContainer, 0.14),
    },
    navRowLabel: {
      color: palette.onSurfaceVariant,
      fontFamily: fontFamilies.medium,
      fontSize: 14,
      fontWeight: "500",
    },
    navRowLabelActive: {
      color: palette.onPrimaryContainer,
      fontWeight: "600",
    },
    sideNavBottom: {
      marginTop: "auto",
      gap: 10,
      paddingTop: 12,
    },
    divider: {
      backgroundColor: palette.outlineVariant,
    },
    accountCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 10,
      backgroundColor: palette.surfaceContainer,
      borderRadius: radius.medium,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: "rgba(20, 22, 46, 0.08)",
    },
    accountAvatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: withAlpha(palette.onPrimaryContainer, 0.16),
      alignItems: "center",
      justifyContent: "center",
    },
    accountCopy: {
      flex: 1,
      minWidth: 0,
    },
    accountName: {
      color: palette.onSurface,
      fontFamily: fontFamilies.medium,
      fontSize: 13,
      fontWeight: "600",
    },
    accountEmail: {
      color: palette.onSurfaceVariant,
      fontSize: 11,
    },
    // Collapsed Rail
    railShell: {
      width: 82,
      flexShrink: 0,
      borderRightWidth: StyleSheet.hairlineWidth,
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
      gap: 12,
      width: "100%",
      alignItems: "center",
    },
    railItem: {
      alignItems: "center",
      gap: 4,
      width: "100%",
    },
    railIndicator: {
      width: 54,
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
      color: palette.onPrimaryContainer,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    railBottom: {
      marginTop: "auto",
      alignItems: "center",
    },
    // Mobile Bottom Bar
    bottomBarSafe: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    bottomBar: {
      flexDirection: "row",
      alignItems: "stretch",
      height: 62,
      paddingHorizontal: 8,
    },
    bottomTab: {
      flex: 1,
      height: "100%",
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
      borderRadius: radius.small,
    },
    bottomTabActive: {
      backgroundColor: withAlpha(palette.onPrimaryContainer, 0.12),
    },
    bottomLabel: {
      color: palette.onSurfaceVariant,
      fontSize: 10.5,
      fontFamily: fontFamilies.regular,
    },
    bottomLabelActive: {
      color: palette.onPrimaryContainer,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
  });
