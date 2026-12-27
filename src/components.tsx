import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import { ReactNode, useMemo, useRef, useState } from "react";
import { Animated, Modal, Pressable, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Chip, IconButton as PaperIconButton, Searchbar, Surface, Switch, Text, TouchableRipple } from "react-native-paper";
import { Member, MemberStatus } from "./data";
import { createCommonStyles, Palette, radius } from "./theme";
import { useAppTheme } from "./theme-context";

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const { colors } = useAppTheme();
  const styles = useComponentStyles();
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);

  return (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <NavigationMenu />
        <Text numberOfLines={1} style={[commonStyles.eyebrow, styles.headerEyebrow]}>{eyebrow}</Text>
        {action}
      </View>
      <Text style={styles.pageTitle}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const navigationItems = [
  { label: "Overview", href: "/(tabs)/index", segment: "index", icon: "view-dashboard-outline" },
  { label: "Members", href: "/(tabs)/members", segment: "members", icon: "account-group-outline" },
  { label: "Check-in", href: "/(tabs)/checkin", segment: "checkin", icon: "qrcode-scan" },
  { label: "Plans", href: "/(tabs)/plans", segment: "plans", icon: "layers-outline" },
] as const satisfies ReadonlyArray<{
  label: string;
  href: Href;
  segment: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
}>;

function NavigationMenu() {
  const [visible, setVisible] = useState(false);
  const { width } = useWindowDimensions();
  const { colors, mode, toggleTheme } = useAppTheme();
  const styles = useComponentStyles();
  const pathname = usePathname();
  const router = useRouter();
  const drawerWidth = Math.min(width * 0.84, 340);
  const slide = useRef(new Animated.Value(-drawerWidth)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const isClosing = useRef(false);

  const openDrawer = () => {
    isClosing.current = false;
    slide.stopAnimation();
    backdropOpacity.stopAnimation();
    slide.setValue(-drawerWidth);
    backdropOpacity.setValue(0);
    setVisible(true);
    requestAnimationFrame(() => {
      Animated.parallel([
        Animated.spring(slide, {
          toValue: 0,
          stiffness: 300,
          damping: 32,
          mass: 0.9,
          overshootClamping: true,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  const closeDrawer = (afterClose?: () => void) => {
    if (isClosing.current) return;
    isClosing.current = true;
    Animated.parallel([
      Animated.timing(slide, {
        toValue: -drawerWidth,
        duration: 190,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 170,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (!finished) return;
      setVisible(false);
      isClosing.current = false;
      afterClose?.();
    });
  };

  if (width >= 960) return null;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open navigation menu"
        onPress={openDrawer}
        style={styles.menuButton}
      >
        <View pointerEvents="none" style={styles.menuGlass}>
          <MaterialCommunityIcons name="menu" size={22} color={colors.text} />
        </View>
      </Pressable>
      <Modal
        visible={visible}
        animationType="none"
        transparent
        statusBarTranslucent
        onRequestClose={() => closeDrawer()}
      >
        <View style={styles.drawerOverlay}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.drawerBackdrop, { opacity: backdropOpacity }]} />
          <Pressable accessibilityLabel="Close navigation menu" style={StyleSheet.absoluteFill} onPress={() => closeDrawer()} />
          <Animated.View style={[styles.drawer, { width: drawerWidth, transform: [{ translateX: slide }] }]}>
            <View style={styles.drawerMaterial} pointerEvents="none" />
            <SafeAreaView style={styles.drawerSafeArea} edges={["top", "bottom"]}>
              <View style={styles.drawerHeader}>
                <View style={styles.drawerBrandMark}>
                  <MaterialCommunityIcons name="dumbbell" size={19} color={colors.onPrimary} />
                </View>
                <View style={styles.drawerBrandCopy}>
                  <Text style={styles.drawerBrandName}>PULSE</Text>
                  <Text style={styles.drawerBrandCaption}>CLUB MANAGEMENT</Text>
                </View>
                <TouchableRipple
                  accessibilityRole="button"
                  accessibilityLabel="Close navigation menu"
                  onPress={() => closeDrawer()}
                  style={styles.drawerClose}
                >
                  <MaterialCommunityIcons name="close" size={20} color={colors.muted} />
                </TouchableRipple>
              </View>

              <Text style={styles.drawerSectionLabel}>WORKSPACE</Text>
              <View style={styles.drawerItems}>
                {navigationItems.map((item) => {
                  const active = pathname.endsWith(item.segment) || (
                    item.segment === "index" && (pathname === "/" || pathname.endsWith("/index"))
                  );
                  return (
                    <TouchableRipple
                      key={item.segment}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        closeDrawer(() => router.replace(item.href));
                      }}
                      style={[styles.drawerItem, active && styles.drawerItemActive]}
                    >
                      <View style={styles.drawerItemContent}>
                        <MaterialCommunityIcons name={item.icon} size={20} color={active ? colors.primary : colors.muted} />
                        <Text style={[styles.drawerItemLabel, active && styles.drawerItemLabelActive]}>{item.label}</Text>
                      </View>
                    </TouchableRipple>
                  );
                })}
              </View>

              <View style={styles.themeControl}>
                <View style={styles.themeControlIcon}>
                  <MaterialCommunityIcons name={mode === "dark" ? "weather-night" : "white-balance-sunny"} size={18} color={colors.primary} />
                </View>
                <Text style={styles.themeControlLabel}>Dark theme</Text>
                <Switch
                  accessibilityLabel="Dark theme"
                  value={mode === "dark"}
                  onValueChange={toggleTheme}
                />
              </View>

              <View style={styles.drawerFooter}>
                <View style={styles.drawerFooterIcon}>
                  <MaterialCommunityIcons name="domain" size={18} color={colors.primary} />
                </View>
                <View style={styles.drawerFooterCopy}>
                  <Text style={styles.drawerFooterTitle}>Pulse Fitness Club</Text>
                  <Text style={styles.drawerFooterSubtitle}>Owner workspace</Text>
                </View>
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
  const styles = useComponentStyles();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.sideNav} edges={["top", "bottom", "left"]}>
      <View style={styles.sideNavBrand}>
        <View style={styles.sideNavBrandMark}>
          <MaterialCommunityIcons name="dumbbell" size={22} color={colors.onPrimary} />
        </View>
        <View style={styles.drawerBrandCopy}>
          <Text style={styles.drawerBrandName}>PULSE</Text>
          <Text style={styles.drawerBrandCaption}>CLUB MANAGEMENT</Text>
        </View>
      </View>
      <Text style={styles.drawerSectionLabel}>WORKSPACE</Text>
      <View style={styles.drawerItems}>
        {navigationItems.map((item) => {
          const active = pathname.endsWith(item.segment) || (
            item.segment === "index" && (pathname === "/" || pathname.endsWith("/index"))
          );
          return (
            <TouchableRipple
              key={item.segment}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => router.replace(item.href)}
              style={[styles.drawerItem, active && styles.drawerItemActive]}
            >
              <View style={styles.drawerItemContent}>
                <MaterialCommunityIcons name={item.icon} size={20} color={active ? colors.primary : colors.muted} />
                <Text style={[styles.drawerItemLabel, active && styles.drawerItemLabelActive]}>{item.label}</Text>
              </View>
            </TouchableRipple>
          );
        })}
      </View>
      <View style={styles.sideNavBottom}>
        <View style={styles.themeControl}>
          <View style={styles.themeControlIcon}>
            <MaterialCommunityIcons name={mode === "dark" ? "weather-night" : "white-balance-sunny"} size={18} color={colors.primary} />
          </View>
          <Text style={styles.themeControlLabel}>Dark theme</Text>
          <Switch accessibilityLabel="Dark theme" value={mode === "dark"} onValueChange={toggleTheme} />
        </View>
        <View style={styles.drawerFooter}>
          <View style={styles.drawerFooterIcon}>
            <MaterialCommunityIcons name="domain" size={18} color={colors.primary} />
          </View>
          <View style={styles.drawerFooterCopy}>
            <Text style={styles.drawerFooterTitle}>Pulse Fitness Club</Text>
            <Text style={styles.drawerFooterSubtitle}>Owner workspace</Text>
          </View>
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
  const styles = useComponentStyles();

  return (
    <PaperIconButton
      mode={filled ? "contained" : "outlined"}
      icon={name}
      accessibilityLabel={name.replace(/-/g, " ")}
      onPress={onPress}
      style={[styles.iconButton, filled && styles.iconButtonFilled]}
      size={20}
    />
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useAppTheme();
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const styles = useComponentStyles();
  const panelStyle = [commonStyles.panel, styles.panel, style];
  const hasCustomSurface = Boolean(StyleSheet.flatten(style)?.backgroundColor);

  if (!hasCustomSurface) {
    return <Surface elevation={1} style={panelStyle}>{children}</Surface>;
  }

  return <Surface elevation={0} style={panelStyle}>{children}</Surface>;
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
  const styles = useComponentStyles();

  return (
    <View style={commonStyles.sectionHeading}>
      <Text style={commonStyles.sectionTitle}>{title}</Text>
      {action ? (
        <Button mode="text" compact onPress={onAction} style={styles.sectionActionButton} labelStyle={commonStyles.sectionAction}>
          {action}
        </Button>
      ) : null}
    </View>
  );
}

export function Avatar({ initials, color, size = 46 }: { initials: string; color: string; size?: number }) {
  const styles = useComponentStyles();

  return (
    <View style={[styles.avatar, { backgroundColor: color, width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.31 }]}>{initials}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: MemberStatus }) {
  const { colors } = useAppTheme();
  const tone =
    status === "Active"
      ? { foreground: colors.onPrimaryContainer, background: colors.primaryContainer }
      : status === "Due soon"
        ? { foreground: colors.onTertiaryContainer, background: colors.tertiaryContainer }
        : { foreground: colors.onErrorContainer, background: colors.errorContainer };

  return <Chip compact style={{ backgroundColor: tone.background }} textStyle={{ color: tone.foreground }}>{status}</Chip>;
}

export function SearchField({
  value,
  onChangeText,
  placeholder = "Search members",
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
      style={styles.searchInput}
      inputStyle={styles.searchTextInput}
      iconColor={colors.muted}
      elevation={0}
    />
  );
}

export function MemberRow({
  member,
  trailing,
  onPress,
}: {
  member: Member;
  trailing?: ReactNode;
  onPress?: () => void;
}) {
  const styles = useComponentStyles();

  const content = (
    <>
      <Avatar initials={member.initials} color={member.color} />
      <View style={styles.memberInfo}>
        <Text numberOfLines={1} style={styles.memberName}>{member.name}</Text>
        <Text numberOfLines={1} style={styles.memberMeta}>{member.plan} · {member.lastVisit}</Text>
      </View>
      {trailing}
    </>
  );

  if (onPress) {
    return (
      <TouchableRipple accessibilityRole="button" onPress={onPress} style={styles.memberRow}>
        <View style={styles.memberRowContent}>{content}</View>
      </TouchableRipple>
    );
  }

  return <View style={styles.memberRow}>{content}</View>;
}

function useComponentStyles() {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
}

const createStyles = (palette: Palette) => StyleSheet.create({
  header: {
    gap: 8,
    paddingBottom: 4,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerEyebrow: {
    flex: 1,
    fontSize: 10,
    letterSpacing: 1.25,
  },
  pageTitle: {
    color: palette.text,
    fontSize: 34,
    fontWeight: "500",
    lineHeight: 42,
  },
  subtitle: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 330,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: radius.control,
    borderColor: palette.outlineVariant,
    borderWidth: 1,
    backgroundColor: palette.surfaceContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  menuButton: {
    width: 48,
    height: 48,
  },
  menuGlass: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: palette.surfaceContainerLow,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerOverlay: {
    flex: 1,
  },
  drawerBackdrop: {
    backgroundColor: palette.scrim,
  },
  drawer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderTopRightRadius: radius.card,
    borderBottomRightRadius: radius.card,
    overflow: "hidden",
  },
  drawerMaterial: {
    ...StyleSheet.absoluteFill,
    backgroundColor: palette.surface,
  },
  drawerSafeArea: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingTop: 15,
    paddingBottom: 34,
  },
  drawerBrandMark: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerBrandCopy: {
    flex: 1,
    gap: 3,
  },
  drawerBrandName: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.8,
  },
  drawerBrandCaption: {
    color: palette.muted,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  drawerClose: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: palette.surfaceContainerHigh,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerSectionLabel: {
    color: palette.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 12,
    marginLeft: 8,
  },
  drawerItems: {
    gap: 6,
  },
  drawerItem: {
    minHeight: 56,
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: radius.pill,
  },
  drawerItemContent: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    flex: 1,
  },
  drawerItemActive: {
    backgroundColor: palette.secondaryContainer,
  },
  drawerItemLabel: {
    flex: 1,
    color: palette.onSurfaceVariant,
    fontSize: 14,
    fontWeight: "600",
  },
  drawerItemLabelActive: {
    color: palette.onSecondaryContainer,
    fontWeight: "600",
  },
  drawerFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: "auto",
    padding: 13,
    borderColor: palette.outlineVariant,
    borderWidth: 1,
    borderRadius: 18,
    backgroundColor: palette.surfaceContainerLow,
  },
  drawerFooterIcon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: palette.primaryContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerFooterCopy: {
    gap: 4,
  },
  drawerFooterTitle: {
    color: palette.text,
    fontSize: 11,
    fontWeight: "700",
  },
  drawerFooterSubtitle: {
    color: palette.muted,
    fontSize: 10,
  },
  themeControl: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    paddingHorizontal: 12,
    borderRadius: radius.medium,
    backgroundColor: palette.surfaceContainerLow,
  },
  themeControlIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.small,
    backgroundColor: palette.primaryContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  themeControlLabel: {
    flex: 1,
    color: palette.text,
    fontSize: 14,
    fontWeight: "500",
  },
  iconButtonFilled: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  panel: {
    padding: 19,
  },
  sectionActionButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderColor: palette.outlineVariant,
    borderWidth: 1,
    backgroundColor: palette.surfaceContainerHigh,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    borderColor: palette.outlineVariant,
    borderWidth: StyleSheet.hairlineWidth,
  },
  avatarText: {
    color: palette.onPrimary,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 54,
    paddingHorizontal: 18,
    backgroundColor: palette.surfaceContainerHigh,
    borderColor: palette.outlineVariant,
    borderWidth: 1,
    borderRadius: radius.control,
    overflow: "hidden",
  },
  searchInput: {
    backgroundColor: palette.surfaceContainerHigh,
    borderRadius: radius.medium,
    minHeight: 56,
  },
  searchTextInput: {
    color: palette.text,
    fontSize: 14,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomColor: palette.outlineVariant,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberRowContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  memberInfo: {
    flex: 1,
    gap: 5,
  },
  memberName: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "700",
  },
  memberMeta: {
    color: palette.muted,
    fontSize: 11,
  },
  sideNav: {
    flexGrow: 0,
    width: 280,
    flexShrink: 0,
    paddingHorizontal: 16,
    paddingVertical: 24,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: palette.outlineVariant,
    backgroundColor: palette.surfaceContainerLow,
  },
  sideNavBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 8,
    marginBottom: 34,
  },
  sideNavBrandMark: {
    width: 44,
    height: 44,
    borderRadius: radius.medium,
    backgroundColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sideNavBottom: {
    marginTop: "auto",
    gap: 12,
  },
});
