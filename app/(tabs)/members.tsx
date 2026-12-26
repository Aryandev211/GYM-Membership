import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassSurface, MemberRow, PageHeader, Panel, SearchField, StatusBadge } from "../../src/components";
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
          <Panel style={styles.emptyState}>
            <Ionicons name="cloud-offline-outline" size={24} color={colors.red} />
            <Text style={styles.emptyTitle}>Could not load members</Text>
            <Text style={styles.emptyCopy}>{loadError}</Text>
            <TouchableOpacity onPress={() => void refresh()} style={styles.retryButton}>
              <Text style={styles.retry}>Try again</Text>
            </TouchableOpacity>
          </Panel>
        ) : filteredMembers.length ? (
          filteredMembers.map((member) => (
            <Panel key={member.id} style={styles.memberCard}>
              <MemberRow member={member} trailing={<StatusBadge status={member.status} />} />
              <View style={styles.memberFooter}>
                <Text style={styles.footerLabel}>NEXT BILLING</Text>
                <Text style={styles.footerValue}>{member.nextBilling}</Text>
                <Ionicons name="chevron-forward" size={15} color={colors.muted} />
              </View>
            </Panel>
          ))
        ) : (
          <Panel style={styles.emptyState}>
            <Ionicons name="search-outline" size={26} color={colors.muted} />
            <Text style={styles.emptyTitle}>No members found</Text>
            <Text style={styles.emptyCopy}>Try a different name or membership status.</Text>
          </Panel>
        )}
      </View>
      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={16} color={colors.muted} />
        <Text style={styles.noteText}>Member records are stored in your gym database.</Text>
      </View>
    </ScrollView>

    <Modal visible={showAddModal} animationType="slide" transparent onRequestClose={() => setShowAddModal(false)}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalOverlay}>
        <GlassSurface style={styles.modalCard}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalContent}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeader}>
              <View style={styles.modalHeadingCopy}>
                <Text style={styles.modalEyebrow}>MEMBER DIRECTORY</Text>
                <Text style={styles.modalTitle}>Add a member</Text>
              </View>
              <TouchableOpacity accessibilityLabel="Close" onPress={() => setShowAddModal(false)} style={styles.modalClose}>
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.formLabel}>FULL NAME</Text>
            <TextInput value={memberName} onChangeText={setMemberName} placeholder="Member name" placeholderTextColor={colors.muted} style={styles.formInput} />
            <Text style={styles.formLabel}>EMAIL ADDRESS</Text>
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
          </ScrollView>
        </GlassSurface>
      </KeyboardAvoidingView>
    </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  addButton: { height: 44, borderRadius: radius.pill, backgroundColor: colors.accent, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  addButtonText: { color: colors.background, fontSize: 12, fontWeight: "800" },
  filterLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1.1 },
  filters: { gap: 8, paddingRight: 16, marginTop: -5 },
  filterChip: { height: 40, borderRadius: radius.pill, paddingHorizontal: 16, backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, flexDirection: "row", alignItems: "center", gap: 7 },
  filterChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  filterTextActive: { color: colors.background },
  filterCount: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: -2 },
  listTitle: { color: colors.text, fontSize: 18, fontWeight: "700" },
  listCount: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  memberList: { gap: 12 },
  memberCard: { paddingHorizontal: 16, paddingVertical: 3 },
  memberFooter: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  footerLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.8, flex: 1 },
  footerValue: { color: colors.text, fontSize: 11, fontWeight: "600" },
  emptyState: { alignItems: "center", gap: 9, paddingVertical: 28, paddingHorizontal: 20 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  emptyCopy: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: "center" },
  note: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: -3, paddingHorizontal: 2 },
  noteText: { color: colors.muted, fontSize: 11, flex: 1 },
  loading: { paddingVertical: 36 },
  retryButton: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.accentDark, borderRadius: radius.pill, marginTop: 3 },
  retry: { color: colors.accent, fontSize: 12, fontWeight: "700" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(3,7,12,0.72)" },
  modalCard: { maxHeight: "92%", paddingHorizontal: 22, paddingTop: 10, backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: "hidden" },
  modalContent: { gap: 11, paddingBottom: 30 },
  sheetHandle: { width: 38, height: 5, borderRadius: radius.pill, alignSelf: "center", backgroundColor: "rgba(255,255,255,0.27)", marginBottom: 8 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  modalHeadingCopy: { gap: 5 },
  modalEyebrow: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  modalTitle: { color: colors.text, fontSize: 24, fontWeight: "800", letterSpacing: -0.7 },
  modalClose: { width: 38, height: 38, borderRadius: radius.pill, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  formLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.9, marginTop: 7 },
  formInput: { height: 52, borderRadius: radius.control, paddingHorizontal: 16, backgroundColor: "rgba(5,10,16,0.26)", borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, color: colors.text, fontSize: 14 },
  planChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  planChoice: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 10, paddingHorizontal: 15, backgroundColor: "rgba(255,255,255,0.04)" },
  planChoiceSelected: { backgroundColor: colors.accentDark, borderColor: colors.accent },
  planChoiceText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  planChoiceTextSelected: { color: colors.accent },
  formError: { color: colors.red, fontSize: 12, lineHeight: 17 },
  saveButton: { height: 52, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginTop: 8 },
  saveButtonDisabled: { opacity: 0.55 },
  saveButtonText: { color: colors.background, fontSize: 13, fontWeight: "800" },
});
