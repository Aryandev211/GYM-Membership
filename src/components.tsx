import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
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
      <View style={styles.headerCopy}>
        <Text style={commonStyles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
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
        <TouchableOpacity onPress={onAction}>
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
    gap: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 6,
  },
  pageTitle: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -1.1,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: radius.control,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonFilled: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  panel: {
    padding: 18,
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
    height: 52,
    paddingHorizontal: 15,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.control,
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
