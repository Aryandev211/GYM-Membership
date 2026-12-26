import { Ionicons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import { GlassStyle, GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { ReactNode, useRef, useState } from "react";
import { Animated, Modal, Platform, Pressable, StyleProp, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View, ViewProps, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Member, MemberStatus } from "./data";
import { colors, commonStyles, radius } from "./theme";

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
  { label: "Overview", href: "/(tabs)/index", segment: "index", icon: "grid-outline" },
  { label: "Members", href: "/(tabs)/members", segment: "members", icon: "people-outline" },
  { label: "Check-in", href: "/(tabs)/checkin", segment: "checkin", icon: "scan-outline" },
  { label: "Plans", href: "/(tabs)/plans", segment: "plans", icon: "layers-outline" },
] as const satisfies ReadonlyArray<{
  label: string;
  href: Href;
  segment: string;
  icon: keyof typeof Ionicons.glyphMap;
}>;

function NavigationMenu() {
  const [visible, setVisible] = useState(false);
  const { width } = useWindowDimensions();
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

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open navigation menu"
        onPress={openDrawer}
        style={styles.menuButton}
      >
        <GlassSurface style={styles.menuGlass} glassEffectStyle="clear" pointerEvents="none">
          <Ionicons name="menu-outline" size={22} color={colors.text} />
        </GlassSurface>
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
            <GlassSurface style={styles.drawerMaterial} pointerEvents="none" />
            <SafeAreaView style={styles.drawerSafeArea} edges={["top", "bottom"]}>
              <View style={styles.drawerHeader}>
                <View style={styles.drawerBrandMark}>
                  <Ionicons name="barbell" size={19} color={colors.background} />
                </View>
                <View style={styles.drawerBrandCopy}>
                  <Text style={styles.drawerBrandName}>PULSE</Text>
                  <Text style={styles.drawerBrandCaption}>CLUB MANAGEMENT</Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Close navigation menu"
                  onPress={() => closeDrawer()}
                  style={styles.drawerClose}
                >
                  <Ionicons name="close" size={20} color={colors.muted} />
                </TouchableOpacity>
              </View>

              <Text style={styles.drawerSectionLabel}>WORKSPACE</Text>
              <View style={styles.drawerItems}>
                {navigationItems.map((item) => {
                  const active = pathname.endsWith(item.segment) || (
                    item.segment === "index" && (pathname === "/" || pathname.endsWith("/index"))
                  );
                  return (
                    <TouchableOpacity
                      key={item.segment}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        closeDrawer(() => router.replace(item.href));
                      }}
                      style={[styles.drawerItem, active && styles.drawerItemActive]}
                    >
                      <Ionicons name={item.icon} size={19} color={active ? colors.accent : colors.muted} />
                      <Text style={[styles.drawerItemLabel, active && styles.drawerItemLabelActive]}>{item.label}</Text>
                      {active ? <View style={styles.drawerActiveMark} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.drawerFooter}>
                <View style={styles.drawerFooterIcon}>
                  <Ionicons name="business-outline" size={17} color={colors.accent} />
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

export function IconButton({
  name,
  onPress,
  filled = false,
}: {
  name: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  filled?: boolean;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.iconButton, filled && styles.iconButtonFilled]}
    >
      <Ionicons name={name} size={20} color={filled ? colors.background : colors.text} />
    </TouchableOpacity>
  );
}

const supportsNativeLiquidGlass = Platform.OS === "ios" && isLiquidGlassAvailable();

export function GlassSurface({
  children,
  style,
  glassEffectStyle = "regular",
  pointerEvents,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  glassEffectStyle?: GlassStyle;
  pointerEvents?: ViewProps["pointerEvents"];
}) {
  if (!supportsNativeLiquidGlass) {
    return <View pointerEvents={pointerEvents} style={style}>{children}</View>;
  }

  return (
    <GlassView
      colorScheme="dark"
      glassEffectStyle={glassEffectStyle}
      pointerEvents={pointerEvents}
      style={[style, styles.nativeGlass]}
    >
      {children}
    </GlassView>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const panelStyle = [commonStyles.panel, styles.panel, style];
  const hasCustomSurface = Boolean(StyleSheet.flatten(style)?.backgroundColor);

  if (!hasCustomSurface) {
    return <GlassSurface style={panelStyle}>{children}</GlassSurface>;
  }

  return <View style={panelStyle}>{children}</View>;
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
  return (
    <View style={commonStyles.sectionHeading}>
      <Text style={commonStyles.sectionTitle}>{title}</Text>
      {action ? (
        <TouchableOpacity onPress={onAction} style={styles.sectionActionButton}>
          <Text style={commonStyles.sectionAction}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function Avatar({ initials, color, size = 46 }: { initials: string; color: string; size?: number }) {
  return (
    <View style={[styles.avatar, { backgroundColor: color, width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.31 }]}>{initials}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: MemberStatus }) {
  const tone =
    status === "Active"
      ? { foreground: colors.accent, background: "#26351a" }
      : status === "Due soon"
        ? { foreground: colors.orange, background: "#39291e" }
        : { foreground: colors.red, background: "#3a2223" };

  return (
    <View style={[styles.badge, { backgroundColor: tone.background }]}>
      <Text style={[styles.badgeText, { color: tone.foreground }]}>{status}</Text>
    </View>
  );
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
  return (
    <GlassSurface style={styles.search} glassEffectStyle="clear">
      <Ionicons name="search-outline" size={19} color={colors.muted} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={styles.searchInput}
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <TouchableOpacity accessibilityLabel="Clear search" onPress={() => onChangeText("")}>
          <Ionicons name="close-circle" size={18} color={colors.muted} />
        </TouchableOpacity>
      ) : null}
    </GlassSurface>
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
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.memberRow}>
        {content}
      </Pressable>
    );
  }

  return <View style={styles.memberRow}>{content}</View>;
}

const styles = StyleSheet.create({
  header: {
    gap: 10,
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
    color: colors.text,
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: -1.5,
    lineHeight: 40,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 330,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: radius.control,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  menuButton: {
    width: 44,
    height: 44,
  },
  menuGlass: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerOverlay: {
    flex: 1,
  },
  drawerBackdrop: {
    backgroundColor: "#000",
  },
  drawer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderRightColor: colors.border,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  drawerMaterial: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.surface,
  },
  nativeGlass: {
    backgroundColor: "transparent",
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
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerBrandCopy: {
    flex: 1,
    gap: 3,
  },
  drawerBrandName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.8,
  },
  drawerBrandCaption: {
    color: colors.muted,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  drawerClose: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerSectionLabel: {
    color: colors.muted,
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
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingHorizontal: 13,
    borderRadius: 16,
  },
  drawerItemActive: {
    backgroundColor: colors.accentDark,
  },
  drawerItemLabel: {
    flex: 1,
    color: "#c1c9c2",
    fontSize: 14,
    fontWeight: "600",
  },
  drawerItemLabelActive: {
    color: colors.accent,
    fontWeight: "800",
  },
  drawerActiveMark: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  drawerFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: "auto",
    padding: 13,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  drawerFooterIcon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: colors.accentDark,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerFooterCopy: {
    gap: 4,
  },
  drawerFooterTitle: {
    color: colors.text,
    fontSize: 11,
    fontWeight: "700",
  },
  drawerFooterSubtitle: {
    color: colors.muted,
    fontSize: 10,
  },
  iconButtonFilled: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  panel: {
    padding: 19,
  },
  sectionActionButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    borderColor: "rgba(255,255,255,0.2)",
    borderWidth: StyleSheet.hairlineWidth,
  },
  avatarText: {
    color: "#fff",
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 54,
    paddingHorizontal: 18,
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.control,
    overflow: "hidden",
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    paddingVertical: 0,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberInfo: {
    flex: 1,
    gap: 5,
  },
  memberName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  memberMeta: {
    color: colors.muted,
    fontSize: 11,
  },
});
