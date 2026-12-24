import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MemberRow, PageHeader, SearchField, StatusBadge } from "../../src/components";
import { members } from "../../src/data";
import { colors, commonStyles, radius } from "../../src/theme";

const filters = ["All", "Active", "Due soon", "Expired"] as const;
type Filter = (typeof filters)[number];

export default function MembersScreen() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const filteredMembers = useMemo(
    () =>
      members.filter((member) => {
        const matchesFilter = filter === "All" || member.status === filter;
        const searchText = `${member.name} ${member.email} ${member.plan}`.toLowerCase();
        return matchesFilter && searchText.includes(query.trim().toLowerCase());
      }),
    [filter, query],
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <PageHeader
        eyebrow="YOUR COMMUNITY"
        title="Members"
        subtitle="246 members · 8 memberships need attention"
        action={
          <TouchableOpacity
            accessibilityLabel="Add member"
            onPress={() => Alert.alert("Add member", "Member creation will be available when the gym backend is connected.")}
            style={styles.addButton}
          >
            <Ionicons name="add" size={23} color={colors.background} />
          </TouchableOpacity>
        }
      />
      <SearchField value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {filters.map((item) => (
          <TouchableOpacity
            key={item}
            onPress={() => setFilter(item)}
            style={[styles.filterChip, filter === item && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item}</Text>
            {item === "All" ? <Text style={[styles.filterCount, filter === item && styles.filterTextActive]}>246</Text> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>{filter === "All" ? "All members" : filter}</Text>
        <Text style={styles.listCount}>{filteredMembers.length} shown</Text>
      </View>
      <View style={styles.memberList}>
        {filteredMembers.length ? (
          filteredMembers.map((member, index) => (
            <View key={member.id} style={[styles.memberCard, index === 0 && styles.firstCard]}>
              <MemberRow member={member} trailing={<StatusBadge status={member.status} />} />
              <View style={styles.memberFooter}>
                <Text style={styles.footerLabel}>NEXT BILLING</Text>
                <Text style={styles.footerValue}>{member.nextBilling}</Text>
                <Ionicons name="chevron-forward" size={15} color={colors.muted} />
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={26} color={colors.muted} />
            <Text style={styles.emptyTitle}>No members found</Text>
            <Text style={styles.emptyCopy}>Try a different name or membership status.</Text>
          </View>
        )}
      </View>
      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={16} color={colors.muted} />
        <Text style={styles.noteText}>Member records are sample data for this frontend preview.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  addButton: { width: 46, height: 46, borderRadius: radius.control, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  filters: { gap: 8, paddingRight: 16 },
  filterChip: { height: 38, borderRadius: radius.pill, paddingHorizontal: 14, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  filterChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  filterTextActive: { color: colors.background },
  filterCount: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: -3 },
  listTitle: { color: colors.text, fontSize: 17, fontWeight: "700" },
  listCount: { color: colors.muted, fontSize: 11 },
  memberList: { gap: 10 },
  memberCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 19, paddingHorizontal: 14, paddingTop: 2 },
  firstCard: { borderColor: "#354232" },
  memberFooter: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 11, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  footerLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.7, flex: 1 },
  footerValue: { color: colors.text, fontSize: 11, fontWeight: "600" },
  emptyState: { alignItems: "center", gap: 8, paddingVertical: 36, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
  emptyCopy: { color: colors.muted, fontSize: 12, textAlign: "center" },
  note: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: -7 },
  noteText: { color: colors.muted, fontSize: 11, flex: 1 },
});
