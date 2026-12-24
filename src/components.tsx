import { Ionicons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import { ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from "react-native";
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
      <NavigationMenu />
      <View style={styles.headerCopy}>
        <Text style={commonStyles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {action}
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

  useEffect(() => {
    if (visible) {
      slide.setValue(-drawerWidth);
      Animated.timing(slide, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [drawerWidth, slide, visible]);

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Open navigation menu"
        onPress={() => setVisible(true)}
        style={styles.menuButton}
      >
        <Ionicons name="menu-outline" size={23} color={colors.text} />
      </TouchableOpacity>
      <Modal
        visible={visible}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.drawerOverlay}>
          <Pressable accessibilityLabel="Close navigation menu" style={StyleSheet.absoluteFill} onPress={() => setVisible(false)} />
          <Animated.View style={[styles.drawer, { width: drawerWidth, transform: [{ translateX: slide }] }]}>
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
                  onPress={() => setVisible(false)}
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
                        setVisible(false);
                        router.replace(item.href);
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

export function Panel({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[commonStyles.panel, styles.panel, style]}>{children}</View>;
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
    <View style={styles.search}>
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
    </View>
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
  return (
    <TouchableOpacity
      accessibilityRole={onPress ? "button" : undefined}
      activeOpacity={onPress ? 0.75 : 1}
      onPress={onPress}
      style={styles.memberRow}
    >
      <Avatar initials={member.initials} color={member.color} />
      <View style={styles.memberInfo}>
        <Text numberOfLines={1} style={styles.memberName}>{member.name}</Text>
        <Text numberOfLines={1} style={styles.memberMeta}>{member.plan} · {member.lastVisit}</Text>
      </View>
      {trailing}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 11,
  },
  headerCopy: {
    flex: 1,
    gap: 6,
  },
  pageTitle: {
    color: colors.text,
    fontSize: 29,
    fontWeight: "800",
    letterSpacing: -1.1,
    lineHeight: 35,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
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
    borderRadius: radius.control,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.62)",
  },
  drawer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.background,
    borderRightColor: colors.border,
    borderRightWidth: 1,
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
