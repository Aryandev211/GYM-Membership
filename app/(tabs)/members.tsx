import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
    <ScrollView contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <PageHeader
        eyebrow="YOUR COMMUNITY"
        title="Members"
        subtitle={`${members.length} members in your directory`}
        action={
          <TouchableOpacity
            accessibilityLabel="Add member"
            onPress={() => Alert.alert("Add member", "Member creation will be available when the gym backend is connected.")}
            style={styles.addButton}
          >
            <Ionicons name="add" size={18} color={colors.background} />
            <Text style={styles.addButtonText}>Add</Text>
          </TouchableOpacity>
        }
      />
      <SearchField value={query} onChangeText={setQuery} />
      <Text style={styles.filterLabel}>MEMBERSHIP STATUS</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {filters.map((item) => (
          <TouchableOpacity
            key={item}
            onPress={() => setFilter(item)}
            style={[styles.filterChip, filter === item && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item}</Text>
            {item === "All" ? <Text style={[styles.filterCount, filter === item && styles.filterTextActive]}>{members.length}</Text> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>{filter === "All" ? "All members" : filter}</Text>
        <Text style={styles.listCount}>{filteredMembers.length} shown</Text>
      </View>
      <View style={styles.memberList}>
        {filteredMembers.length ? (
          filteredMembers.map((member) => (
            <View key={member.id} style={styles.memberCard}>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  addButton: { height: 44, borderRadius: radius.pill, backgroundColor: colors.accent, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  addButtonText: { color: colors.background, fontSize: 12, fontWeight: "800" },
  filterLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  filters: { gap: 8, paddingRight: 16, marginTop: -6 },
  filterChip: { height: 39, borderRadius: radius.pill, paddingHorizontal: 15, backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  filterChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  filterTextActive: { color: colors.background },
  filterCount: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: -2 },
  listTitle: { color: colors.text, fontSize: 18, fontWeight: "700" },
  listCount: { color: colors.muted, fontSize: 11 },
  memberList: { gap: 11 },
  memberCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 23, paddingHorizontal: 15, paddingTop: 3 },
  memberFooter: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  footerLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.8, flex: 1 },
  footerValue: { color: colors.text, fontSize: 11, fontWeight: "600" },
  emptyState: { alignItems: "center", gap: 8, paddingVertical: 36, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 24 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
  emptyCopy: { color: colors.muted, fontSize: 12, textAlign: "center" },
  note: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: -7 },
  noteText: { color: colors.muted, fontSize: 11, flex: 1 },
});
