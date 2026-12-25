import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MemberRow, PageHeader, SearchField, StatusBadge } from "../../src/components";
import { createMember, getMembers, getPlans } from "../../src/backend";
import { Member, MembershipPlan } from "../../src/data";
import { colors, commonStyles, radius } from "../../src/theme";

const filters = ["All", "Active", "Due soon", "Expired"] as const;
type Filter = (typeof filters)[number];

export default function MembersScreen() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [nextMembers, nextPlans] = await Promise.all([getMembers(), getPlans()]);
      setMembers(nextMembers);
      setPlans(nextPlans);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load members.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  const filteredMembers = useMemo(
    () =>
      members.filter((member) => {
        const matchesFilter = filter === "All" || member.status === filter;
        const searchText = `${member.name} ${member.email} ${member.plan}`.toLowerCase();
        return matchesFilter && searchText.includes(query.trim().toLowerCase());
      }),
    [filter, query],
  );

  const saveMember = async () => {
    setFormError(null);
    if (!memberName.trim() || !memberEmail.trim() || !selectedPlanId) {
      setFormError("Enter the member's name and email, then choose a plan.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(memberEmail.trim())) {
      setFormError("Enter a valid email address.");
      return;
    }

    setSaving(true);
    try {
      await createMember({ name: memberName, email: memberEmail, planId: selectedPlanId });
      setShowAddModal(false);
      setMemberName("");
      setMemberEmail("");
      setSelectedPlanId("");
      await refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save this member.");
    } finally {
      setSaving(false);
    }
  };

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
            onPress={() => setShowAddModal(true)}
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
        {loading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : loadError ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Could not load members</Text>
            <Text style={styles.emptyCopy}>{loadError}</Text>
            <TouchableOpacity onPress={() => void refresh()}><Text style={styles.retry}>Try again</Text></TouchableOpacity>
          </View>
        ) : filteredMembers.length ? (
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
        <Text style={styles.noteText}>Member records are stored in your gym database.</Text>
      </View>
    </ScrollView>

    <Modal visible={showAddModal} animationType="slide" transparent onRequestClose={() => setShowAddModal(false)}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add a member</Text>
            <TouchableOpacity accessibilityLabel="Close" onPress={() => setShowAddModal(false)}>
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>
          <Text style={styles.formLabel}>FULL NAME</Text>
          <TextInput value={memberName} onChangeText={setMemberName} placeholder="Member name" placeholderTextColor={colors.muted} style={styles.formInput} />
          <Text style={styles.formLabel}>EMAIL</Text>
          <TextInput value={memberEmail} onChangeText={setMemberEmail} autoCapitalize="none" keyboardType="email-address" placeholder="member@example.com" placeholderTextColor={colors.muted} style={styles.formInput} />
          <Text style={styles.formLabel}>MEMBERSHIP PLAN</Text>
          <View style={styles.planChoices}>
            {plans.map((plan) => (
              <TouchableOpacity key={plan.id} onPress={() => setSelectedPlanId(plan.id)} style={[styles.planChoice, selectedPlanId === plan.id && styles.planChoiceSelected]}>
                <Text style={[styles.planChoiceText, selectedPlanId === plan.id && styles.planChoiceTextSelected]}>{plan.name}</Text>
              </TouchableOpacity>
            ))}
            {!plans.length ? <Text style={styles.emptyCopy}>Add a plan in Supabase before creating a member.</Text> : null}
          </View>
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <TouchableOpacity disabled={saving || !plans.length} onPress={() => void saveMember()} style={[styles.saveButton, (saving || !plans.length) && styles.saveButtonDisabled]}>
            {saving ? <ActivityIndicator color={colors.background} /> : <Text style={styles.saveButtonText}>Save member</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
  loading: { paddingVertical: 36 },
  retry: { color: colors.accent, fontSize: 12, fontWeight: "700", marginTop: 7 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.65)" },
  modalCard: { gap: 11, padding: 22, paddingBottom: 30, borderTopLeftRadius: 25, borderTopRightRadius: 25, backgroundColor: colors.background },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 3 },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: "800" },
  formLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.8, marginTop: 5 },
  formInput: { height: 48, borderRadius: radius.control, paddingHorizontal: 13, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 13 },
  planChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  planChoice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 13, backgroundColor: colors.surface },
  planChoiceSelected: { backgroundColor: colors.accentDark, borderColor: colors.accent },
  planChoiceText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  planChoiceTextSelected: { color: colors.accent },
  formError: { color: colors.red, fontSize: 12, lineHeight: 17 },
  saveButton: { height: 49, borderRadius: radius.control, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginTop: 4 },
  saveButtonDisabled: { opacity: 0.55 },
  saveButtonText: { color: colors.background, fontSize: 13, fontWeight: "800" },
});
