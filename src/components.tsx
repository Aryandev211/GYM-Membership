import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import { ReactNode, useMemo, useRef, useState } from "react";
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
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Button,
  Divider,
  IconButton as PaperIconButton,
  Searchbar,
  Surface,
  Switch,
  Text,
  TouchableRipple,
} from "react-native-paper";
import { useAuth } from "./auth";
import { Member, MemberStatus } from "./data";
import { MotionActivePill, motionDuration, motionEasing, useReducedMotion } from "./motion";
import { createCommonStyles, m3Elevation, Palette, radius, ThemeMode, webBackdropBlur, withAlpha } from "./theme";
import { useAppTheme } from "./theme-context";

export const WIDE_BREAKPOINT = 1024;
export const MEDIUM_BREAKPOINT = 600;

export const navigationItems = [
  {
    label: "Overview",
    href: "/(tabs)/index",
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
  const { colors } = useAppTheme();
  const iconSize = Math.round(size * 0.52);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        backgroundColor: colors.primary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <MaterialCommunityIcons name="dumbbell" size={iconSize} color={colors.onPrimary} />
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
  const { colors, mode, toggleTheme } = useAppTheme();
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

  const drawerWidth = Math.min(width * 0.82, 320);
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
        Animated.timing(slide, {
          toValue: 0,
          duration: motionDuration.medium2,
          easing: motionEasing.emphasizedDecelerate,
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
      <PaperIconButton
        icon="menu"
        size={24}
        iconColor={colors.onSurface}
        accessibilityLabel="Open navigation menu"
        onPress={openDrawer}
        style={styles.menuIconButton}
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
              styles.drawer,
              { width: drawerWidth, transform: [{ translateX: slide }] },
            ]}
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
                <PaperIconButton
                  icon="close"
                  size={20}
                  iconColor={colors.onSurfaceVariant}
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
                <View style={styles.profileCard}>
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
                </View>

                <Text variant="labelSmall" style={styles.drawerSectionLabel}>
                  SETTINGS
                </Text>
                <TouchableRipple
                  borderless
                  onPress={toggleTheme}
                  style={styles.drawerPrefRow}
                >
                  <View style={styles.drawerPrefContent}>
                    <MaterialCommunityIcons
                      name={mode === "dark" ? "weather-night" : "white-balance-sunny"}
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <Text variant="labelLarge" style={styles.drawerItemLabel}>
                      Dark theme
                    </Text>
                    <Switch
                      accessibilityLabel="Dark theme"
                      value={mode === "dark"}
                      onValueChange={toggleTheme}
                    />
                  </View>
                </TouchableRipple>

                <Divider style={styles.drawerDivider} />

                <Text variant="labelSmall" style={styles.drawerSectionLabel}>
                  ACCOUNT
                </Text>
                <TouchableRipple
                  borderless
                  onPress={() => closeDrawer(() => showInformation(
                    "Manage accounts",
                    `Signed in as ${session?.user.email ?? "Owner account"}. To use a different account, sign out and sign in again.`,
                  ))}
                  style={styles.drawerItem}
                >
                  <View style={styles.drawerItemContent}>
                    <MaterialCommunityIcons
                      name="account-cog-outline"
                      size={22}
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
                </TouchableRipple>
                <TouchableRipple
                  borderless
                  onPress={() => closeDrawer(() => showInformation(
                    "Privacy",
                    "Gym membership and account data is stored in the Supabase project configured for this app. Contact your project administrator for questions about access or data handling.",
                  ))}
                  style={styles.drawerItem}
                >
                  <View style={styles.drawerItemContent}>
                    <MaterialCommunityIcons
                      name="shield-lock-outline"
                      size={22}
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
                </TouchableRipple>
              </ScrollView>

              <View style={styles.drawerBottom}>
                <Button
                  mode="outlined"
                  icon="logout"
                  onPress={() => closeDrawer(confirmSignOut)}
                  style={styles.signOutBtn}
                >
                  Sign out
                </Button>
              </View>
            </SafeAreaView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

export function WorkspaceSidebar() {
  const { colors, mode, toggleTheme } = useAppTheme();
  const { session } = useAuth();
  const styles = useComponentStyles();
  const pathname = usePathname();
  const router = useRouter();
  const { isDesktop } = useResponsiveLayout();
  const confirmSignOut = useSignOutConfirm();

  if (!isDesktop) {
    // Material 3 Navigation Rail for Tablet / Medium breakpoints
    return (
      <SafeAreaView style={styles.rail} edges={["top", "bottom", "left"]}>
        <View style={styles.railBrand}>
          <BrandMark size={40} />
        </View>
        <View style={styles.railItems}>
          {navigationItems.map((item) => {
            const active = isRouteActive(pathname, item.segment);
            return (
              <Pressable
                key={item.segment}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
                onPress={() => router.replace(item.href)}
                style={styles.railItem}
              >
                <MotionActivePill
                  active={active}
                  backgroundColor={colors.secondaryContainer}
                  style={styles.railIndicator}
                >
                  <MaterialCommunityIcons
                    name={active ? item.activeIcon : item.icon}
                    size={22}
                    color={active ? colors.onSecondaryContainer : colors.onSurfaceVariant}
                  />
                </MotionActivePill>
                <Text
                  variant="labelSmall"
                  numberOfLines={1}
                  style={[styles.railLabel, active && styles.railLabelActive]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.railBottom}>
          <PaperIconButton
            icon={mode === "dark" ? "white-balance-sunny" : "weather-night"}
            size={20}
            iconColor={colors.onSurfaceVariant}
            accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} theme`}
            onPress={toggleTheme}
          />
          <PaperIconButton
            icon="logout"
            size={20}
            iconColor={colors.onSurfaceVariant}
            accessibilityLabel="Sign out"
            onPress={confirmSignOut}
          />
        </View>
      </SafeAreaView>
    );
  }

  // Material 3 Persistent Navigation Drawer for Desktop / Wide breakpoints
  return (
    <SafeAreaView style={styles.sideNav} edges={["top", "bottom", "left"]}>
      <View style={styles.sideNavBrand}>
        <BrandMark size={40} />
        <View style={styles.drawerBrandCopy}>
          <Text variant="titleMedium" style={styles.drawerBrandName}>
            Pulse Club
          </Text>
          <Text variant="labelSmall" style={styles.drawerBrandCaption}>
            Admin Workspace
          </Text>
        </View>
      </View>

      <Text variant="labelSmall" style={styles.drawerSectionLabel}>
        WORKSPACE
      </Text>
      <View style={styles.drawerItems}>
        {navigationItems.map((item) => {
          const active = isRouteActive(pathname, item.segment);
          return (
            <TouchableRipple
              key={item.segment}
              borderless
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => router.replace(item.href)}
              style={[styles.drawerItem, active && styles.drawerItemActive]}
            >
              <View style={styles.drawerItemContent}>
                <MaterialCommunityIcons
                  name={active ? item.activeIcon : item.icon}
                  size={22}
                  color={active ? colors.onSecondaryContainer : colors.onSurfaceVariant}
                />
                <Text
                  variant="labelLarge"
                  style={[styles.drawerItemLabel, active && styles.drawerItemLabelActive]}
                >
                  {item.label}
                </Text>
              </View>
            </TouchableRipple>
          );
        })}
      </View>

      <View style={styles.sideNavBottom}>
        <Divider style={styles.drawerDivider} />
        <TouchableRipple borderless onPress={toggleTheme} style={styles.drawerPrefRow}>
          <View style={styles.drawerPrefContent}>
            <MaterialCommunityIcons
              name={mode === "dark" ? "weather-night" : "white-balance-sunny"}
              size={20}
              color={colors.onSurfaceVariant}
            />
            <Text variant="labelLarge" style={styles.drawerItemLabel}>
              Dark theme
            </Text>
            <Switch
              accessibilityLabel="Dark theme"
              value={mode === "dark"}
              onValueChange={toggleTheme}
            />
          </View>
        </TouchableRipple>

        <View style={styles.accountCard}>
          <View style={styles.accountAvatar}>
            <MaterialCommunityIcons
              name="shield-account-outline"
              size={19}
              color={colors.onPrimaryContainer}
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
          <PaperIconButton
            icon="logout"
            size={18}
            iconColor={colors.onSurfaceVariant}
            accessibilityLabel="Sign out"
            onPress={confirmSignOut}
            style={styles.accountSignOut}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

export function MobileBottomBar() {
  const { colors } = useAppTheme();
  const styles = useComponentStyles();
  const pathname = usePathname();
  const router = useRouter();
  const { isMobile } = useResponsiveLayout();

  if (!isMobile) return null;

  return (
    <SafeAreaView pointerEvents="box-none" style={styles.bottomBarSafe} edges={["bottom"]}>
      <View style={styles.bottomBarFloatWrap}>
        <View style={styles.bottomBar}>
          {navigationItems.map((item) => {
            const active = isRouteActive(pathname, item.segment);
            return (
              <Pressable
                key={item.segment}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
                onPress={() => router.replace(item.href)}
                style={styles.bottomTab}
              >
                <MotionActivePill
                  active={active}
                  backgroundColor={colors.secondaryContainer}
                  style={styles.bottomPill}
                >
                  <MaterialCommunityIcons
                    name={active ? item.activeIcon : item.icon}
                    size={22}
                    color={active ? colors.onSecondaryContainer : colors.onSurfaceVariant}
                  />
                </MotionActivePill>
                <Text
                  variant="labelSmall"
                  numberOfLines={1}
                  style={[styles.bottomLabel, active && styles.bottomLabelActive]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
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
  const { colors } = useAppTheme();
  return (
    <PaperIconButton
      mode={filled ? "contained" : "outlined"}
      icon={name}
      iconColor={filled ? colors.onPrimary : colors.onSurfaceVariant}
      accessibilityLabel={name.replace(/-/g, " ")}
      onPress={onPress}
      size={20}
    />
  );
}

export function Panel({
  children,
  style,
  tonal = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tonal?: boolean;
}) {
  const { colors } = useAppTheme();
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const styles = useComponentStyles();

  return (
    <Surface
      elevation={0}
      style={[
        commonStyles.panel,
        tonal && styles.panelTonal,
        styles.panel,
        style,
      ]}
    >
      {children}
    </Surface>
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
  const { colors } = useAppTheme();
  const styles = useComponentStyles();

  const toneMap = {
    primary: { bg: colors.primaryContainer, fg: colors.onPrimaryContainer },
    secondary: { bg: colors.secondaryContainer, fg: colors.onSecondaryContainer },
    tertiary: { bg: colors.tertiaryContainer, fg: colors.onTertiaryContainer },
    warning: { bg: colors.warningContainer, fg: colors.onWarningContainer },
    success: { bg: colors.successContainer, fg: colors.onSuccessContainer },
  }[tone];

  return (
    <Panel style={[styles.metricCard, style]}>
      <View style={styles.metricTop}>
        <Text variant="labelMedium" style={styles.metricLabel} numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.metricIconBox, { backgroundColor: toneMap.bg }]}>
          <MaterialCommunityIcons name={icon} size={18} color={toneMap.fg} />
        </View>
      </View>
      <Text variant="headlineLarge" style={styles.metricValue}>
        {value}
      </Text>
      {hint ? (
        <Text variant="bodySmall" style={styles.metricHint} numberOfLines={1}>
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
        <Button
          mode="text"
          compact
          onPress={onAction}
          labelStyle={commonStyles.sectionAction}
        >
          {action}
        </Button>
      ) : null}
    </View>
  );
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
      }}
    >
      <Text
        style={{
          color: "#FFFFFF",
          fontFamily: "Roboto_500Medium",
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
  const { colors } = useAppTheme();
  const tone =
    status === "Active"
      ? { fg: colors.onSuccessContainer, bg: colors.successContainer, dot: colors.success }
      : status === "Due soon"
        ? { fg: colors.onWarningContainer, bg: colors.warningContainer, dot: colors.warning }
        : { fg: colors.onErrorContainer, bg: colors.errorContainer, dot: colors.error };

  return (
    <View style={[staticStyles.statusBadge, { backgroundColor: tone.bg }]}>
      <View style={[staticStyles.statusDot, { backgroundColor: tone.dot }]} />
      <Text variant="labelSmall" style={{ color: tone.fg, fontFamily: "Roboto_500Medium" }}>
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
    <Searchbar
      accessibilityLabel={placeholder}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.onSurfaceVariant}
      style={styles.searchInput}
      inputStyle={styles.searchTextInput}
      iconColor={colors.onSurfaceVariant}
      elevation={0}
    />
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
      <TouchableRipple accessibilityRole="button" onPress={onPress}>
        {inner}
      </TouchableRipple>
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
  const { colors } = useAppTheme();
  const styles = useComponentStyles();
  const iconBg = tone === "error" ? colors.errorContainer : colors.surfaceContainerHigh;
  const iconFg = tone === "error" ? colors.onErrorContainer : colors.onSurfaceVariant;

  return (
    <View style={styles.emptyState}>
      <View style={[styles.emptyIconCircle, { backgroundColor: iconBg }]}>
        <MaterialCommunityIcons name={icon} size={26} color={iconFg} />
      </View>
      <Text variant="titleMedium" style={styles.emptyTitle}>
        {title}
      </Text>
      <Text variant="bodyMedium" style={styles.emptyDescription}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Button mode="contained-tonal" onPress={onAction} style={styles.emptyAction}>
          {actionLabel}
        </Button>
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
      gap: 4,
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
      gap: 6,
    },
    pageTitle: {
      color: palette.onSurface,
      fontFamily: "Roboto_400Regular",
    },
    subtitle: {
      color: palette.onSurfaceVariant,
      marginTop: 2,
    },
    subtitleMobile: {
      color: palette.onSurfaceVariant,
      paddingHorizontal: 8,
    },
    menuIconButton: {
      marginLeft: -8,
      marginVertical: 0,
    },
    // Drawer & Modal
    drawerOverlay: {
      flex: 1,
    },
    drawerBackdrop: {
      backgroundColor: mode === "dark" ? "rgba(0, 0, 0, 0.56)" : "rgba(17, 19, 24, 0.34)",
      ...webBackdropBlur(6),
    },
    drawer: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      backgroundColor: withAlpha(palette.surfaceContainerLow, mode === "dark" ? 0.94 : 0.96),
      borderTopRightRadius: radius.large,
      borderBottomRightRadius: radius.large,
      overflow: "hidden",
      ...m3Elevation(mode, 3),
      ...webBackdropBlur(20),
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
      paddingHorizontal: 8,
      paddingTop: 6,
      paddingBottom: 20,
    },
    drawerBrandCopy: {
      flex: 1,
      gap: 1,
    },
    drawerBrandName: {
      color: palette.onSurface,
      fontFamily: "Roboto_500Medium",
    },
    drawerBrandCaption: {
      color: palette.onSurfaceVariant,
    },
    drawerSectionLabel: {
      color: palette.onSurfaceVariant,
      paddingHorizontal: 14,
      paddingTop: 8,
      paddingBottom: 8,
      letterSpacing: 0.8,
    },
    drawerItems: {
      gap: 4,
    },
    drawerItem: {
      height: 48,
      borderRadius: radius.pill,
      justifyContent: "center",
    },
    drawerItemActive: {
      backgroundColor: palette.secondaryContainer,
    },
    drawerItemContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 16,
    },
    drawerItemLabel: {
      flex: 1,
      color: palette.onSurfaceVariant,
    },
    drawerItemLabelActive: {
      color: palette.onSecondaryContainer,
      fontFamily: "Roboto_500Medium",
    },
    drawerDivider: {
      marginVertical: 14,
      marginHorizontal: 10,
      backgroundColor: palette.outlineVariant,
    },
    drawerPrefRow: {
      height: 48,
      borderRadius: radius.pill,
      justifyContent: "center",
    },
    drawerPrefContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 16,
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
      borderRadius: radius.medium,
      backgroundColor: palette.surfaceContainer,
    },
    accountAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.primaryContainer,
      alignItems: "center",
      justifyContent: "center",
    },
    accountCopy: {
      flex: 1,
      minWidth: 0,
    },
    accountName: {
      color: palette.onSurface,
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
      marginHorizontal: 4,
      borderRadius: radius.medium,
      backgroundColor: palette.surfaceContainer,
    },
    profileAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      overflow: "hidden",
      backgroundColor: palette.primaryContainer,
      alignItems: "center",
      justifyContent: "center",
    },
    profileAvatarImage: {
      width: "100%",
      height: "100%",
    },
    profileInitials: {
      color: palette.onPrimaryContainer,
      fontFamily: "Roboto_500Medium",
    },
    accountSignOut: {
      margin: 0,
    },
    signOutBtn: {
      borderColor: palette.outlineVariant,
    },
    // Persistent Desktop Drawer
    sideNav: {
      width: 268,
      flexShrink: 0,
      backgroundColor: withAlpha(palette.surfaceContainerLow, mode === "dark" ? 0.92 : 0.94),
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: palette.outlineVariant,
      paddingHorizontal: 14,
      paddingVertical: 18,
      ...webBackdropBlur(14),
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
    // Tablet Navigation Rail
    rail: {
      width: 84,
      flexShrink: 0,
      backgroundColor: withAlpha(palette.surfaceContainerLow, mode === "dark" ? 0.92 : 0.94),
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: palette.outlineVariant,
      alignItems: "center",
      paddingVertical: 16,
      ...webBackdropBlur(14),
    },
    railBrand: {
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
      height: 32,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    railIndicatorActive: {
      backgroundColor: palette.secondaryContainer,
    },
    railLabel: {
      color: palette.onSurfaceVariant,
      fontSize: 11,
    },
    railLabelActive: {
      color: palette.onSurface,
      fontFamily: "Roboto_500Medium",
    },
    railBottom: {
      marginTop: "auto",
      alignItems: "center",
      gap: 4,
    },
    bottomBarSafe: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "transparent",
    },
    bottomBarFloatWrap: {
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    bottomBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      height: 68,
      paddingHorizontal: 10,
      borderRadius: radius.pill,
      backgroundColor: withAlpha(palette.surfaceContainer, mode === "dark" ? 0.86 : 0.88),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: withAlpha(palette.outlineVariant, mode === "dark" ? 0.75 : 0.85),
      ...m3Elevation(mode, 3),
      ...webBackdropBlur(20),
    },
    bottomTab: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
    },
    bottomPill: {
      width: 60,
      height: 32,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    bottomLabel: {
      color: palette.onSurfaceVariant,
      fontSize: 11,
    },
    bottomLabelActive: {
      color: palette.onSurface,
      fontFamily: "Roboto_500Medium",
    },
    // Panels & Cards
    panel: {
      padding: 18,
      ...m3Elevation(mode, 1),
    },
    panelTonal: {
      backgroundColor: palette.surfaceContainerLow,
      borderWidth: 0,
    },
    metricCard: {
      padding: 18,
      gap: 8,
      justifyContent: "space-between",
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
    },
    metricIconBox: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    metricValue: {
      color: palette.onSurface,
      fontFamily: "Roboto_400Regular",
      fontVariant: ["tabular-nums"],
    },
    metricHint: {
      color: palette.onSurfaceVariant,
    },
    // Searchbar
    searchInput: {
      backgroundColor: palette.surfaceContainerHigh,
      borderRadius: radius.pill,
      height: 50,
    },
    searchTextInput: {
      color: palette.onSurface,
      fontSize: 14,
      minHeight: 0,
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
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    emptyTitle: {
      color: palette.onSurface,
      textAlign: "center",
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
