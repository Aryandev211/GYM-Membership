import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Button, Chip, Dialog, Portal, Text, TextInput } from "react-native-paper";
import { MemberRow, PageHeader, Panel, SearchField, StatusBadge } from "../../src/components";
import { createMember, getMembers, getPlans } from "../../src/backend";
import { Member, MembershipPlan } from "../../src/data";
import { createCommonStyles, Palette } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

const filters = ["All", "Active", "Due soon", "Expired"] as const;
type Filter = (typeof filters)[number];

export default function MembersScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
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
          <Button accessibilityLabel="Add member" icon="plus" mode="contained" onPress={() => setShowAddModal(true)}>
            Add member
          </Button>
        }
      />
      <SearchField value={query} onChangeText={setQuery} />
      <Text style={styles.filterLabel}>MEMBERSHIP STATUS</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {filters.map((item) => (
          <Chip
            key={item}
            selected={filter === item}
            showSelectedCheck={false}
            onPress={() => setFilter(item)}
            style={styles.filterChip}
          >
            {item === "All" ? `All · ${members.length}` : item}
          </Chip>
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
            <MaterialCommunityIcons name="cloud-off-outline" size={24} color={colors.red} />
            <Text style={styles.emptyTitle}>Could not load members</Text>
            <Text style={styles.emptyCopy}>{loadError}</Text>
            <Button mode="outlined" onPress={() => void refresh()}>Try again</Button>
          </Panel>
        ) : filteredMembers.length ? (
          filteredMembers.map((member) => (
            <Panel key={member.id} style={styles.memberCard}>
              <MemberRow member={member} trailing={<StatusBadge status={member.status} />} />
              <View style={styles.memberFooter}>
                <Text style={styles.footerLabel}>NEXT BILLING</Text>
                <Text style={styles.footerValue}>{member.nextBilling}</Text>
                <MaterialCommunityIcons name="chevron-right" size={18} color={colors.muted} />
              </View>
            </Panel>
          ))
        ) : (
          <Panel style={styles.emptyState}>
            <MaterialCommunityIcons name="magnify" size={26} color={colors.muted} />
            <Text style={styles.emptyTitle}>No members found</Text>
            <Text style={styles.emptyCopy}>Try a different name or membership status.</Text>
          </Panel>
        )}
      </View>
      <View style={styles.note}>
        <MaterialCommunityIcons name="information-outline" size={16} color={colors.muted} />
        <Text style={styles.noteText}>Member records are stored in your gym database.</Text>
      </View>
    </ScrollView>

    <Portal>
      <Dialog visible={showAddModal} onDismiss={() => setShowAddModal(false)} style={styles.dialog}>
        <Dialog.Title>Add a member</Dialog.Title>
        <Dialog.Content style={styles.dialogContent}>
          <TextInput
            label="Full name"
            mode="outlined"
            value={memberName}
            onChangeText={setMemberName}
            autoComplete="name"
          />
          <TextInput
            label="Email address"
            mode="outlined"
            value={memberEmail}
            onChangeText={setMemberEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <Text variant="labelLarge" style={styles.planLabel}>Membership plan</Text>
          <View style={styles.planChoices}>
            {plans.map((plan) => (
              <Chip
                key={plan.id}
                selected={selectedPlanId === plan.id}
                showSelectedCheck={false}
                onPress={() => setSelectedPlanId(plan.id)}
              >
                {plan.name}
              </Chip>
            ))}
            {!plans.length ? <Text style={styles.emptyCopy}>Add a plan in Supabase before creating a member.</Text> : null}
          </View>
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={() => setShowAddModal(false)}>Cancel</Button>
          <Button
            mode="contained"
            disabled={saving || !plans.length}
            loading={saving}
            onPress={() => void saveMember()}
          >
            Save member
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  filterLabel: { color: palette.muted, fontSize: 11, fontWeight: "500", letterSpacing: 0.2 },
  filters: { gap: 8, paddingRight: 16, marginTop: -4 },
  filterChip: { backgroundColor: palette.surfaceContainerLow, borderColor: palette.outlineVariant },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: -2 },
  listTitle: { color: palette.text, fontSize: 18, fontWeight: "600" },
  listCount: { color: palette.muted, fontSize: 11, fontWeight: "500" },
  memberList: { gap: 12 },
  memberCard: { paddingHorizontal: 16, paddingVertical: 3 },
  memberFooter: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, borderTopColor: palette.outlineVariant, borderTopWidth: StyleSheet.hairlineWidth },
  footerLabel: { color: palette.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.5, flex: 1 },
  footerValue: { color: palette.text, fontSize: 11, fontWeight: "500" },
  emptyState: { alignItems: "center", gap: 9, paddingVertical: 28, paddingHorizontal: 20 },
  emptyTitle: { color: palette.text, fontSize: 16, fontWeight: "600" },
  emptyCopy: { color: palette.muted, fontSize: 12, lineHeight: 18, textAlign: "center" },
  note: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: -3, paddingHorizontal: 2 },
  noteText: { color: palette.muted, fontSize: 11, flex: 1 },
  loading: { paddingVertical: 36 },
  dialog: { width: "92%", maxWidth: 520, alignSelf: "center" },
  dialogContent: { gap: 14 },
  planLabel: { color: palette.onSurfaceVariant, marginTop: 4 },
  planChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  formError: { color: palette.error, fontSize: 12, lineHeight: 17 },
});
