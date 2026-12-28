import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ActivityIndicator,
  DataTable,
  Dialog,
  Portal,
  Snackbar,
  Text,
  TextInput,
} from "react-native-paper";
import {
  createMember,
  deleteMember,
  getMembers,
  getPlans,
  renewMembership,
  updateMember,
} from "../../src/backend";
import {
  Avatar,
  EmptyState,
  MemberRow,
  PageHeader,
  Panel,
  SearchField,
  StatusBadge,
  useResponsiveLayout,
} from "../../src/components";
import { Member, MembershipPlan } from "../../src/data";
import {
  LiquidGlassButton,
  LiquidGlassChip,
  LiquidGlassContainer,
  LiquidGlassSurface,
} from "../../src/liquid-glass";
import { MotionFadeSlide, motionDuration } from "../../src/motion";
import {
  createCommonStyles,
  fontFamilies,
  glassElevation,
  Palette,
  radius,
  ThemeMode,
  webBackdropBlur,
  withAlpha,
} from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

const filters = ["All", "Active", "Due soon", "Expired"] as const;
type Filter = (typeof filters)[number];
const MEMBER_PAGE_SIZE = 15;

export default function MembersScreen() {
  const { colors, mode } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isMobile, isWide, width } = useResponsiveLayout();
  const showTable = width >= 840;

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [visibleMemberCount, setVisibleMemberCount] = useState(MEMBER_PAGE_SIZE);
  const [manageQuery, setManageQuery] = useState("");
  const [visibleManageMemberCount, setVisibleManageMemberCount] = useState(MEMBER_PAGE_SIZE);
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const [showManageDialog, setShowManageDialog] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [managedMember, setManagedMember] = useState<Member | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  const inputTheme = useMemo(
    () => ({ colors: { background: colors.surfaceContainerLowest } }),
    [colors.surfaceContainerLowest],
  );

  const refresh = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true);
    setLoadError(null);
    try {
      const [nextMembers, nextPlans] = await Promise.all([getMembers(), getPlans()]);
      setMembers(nextMembers);
      setPlans(nextPlans);
      hasLoadedRef.current = true;
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load members.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const filterCounts = useMemo(() => {
    return {
      All: members.length,
      Active: members.filter((m) => m.status === "Active").length,
      "Due soon": members.filter((m) => m.status === "Due soon").length,
      Expired: members.filter((m) => m.status === "Expired").length,
    };
  }, [members]);

  const filteredMembers = useMemo(
    () =>
      members.filter((member) => {
        const matchesFilter = filter === "All" || member.status === filter;
        const searchText = `${member.name} ${member.email} ${member.plan}`.toLowerCase();
        return matchesFilter && searchText.includes(query.trim().toLowerCase());
      }),
    [members, filter, query],
  );
  const visibleMembers = filteredMembers.slice(0, visibleMemberCount);
  const manageableMembers = useMemo(() => {
    const search = manageQuery.trim().toLowerCase();
    if (!search) return members;
    return members.filter((member) =>
      `${member.name} ${member.email} ${member.plan}`.toLowerCase().includes(search),
    );
  }, [manageQuery, members]);
  const visibleManageMembers = manageableMembers.slice(0, visibleManageMemberCount);

  const openAddDialog = () => {
    setEditingMemberId(null);
    setMemberName("");
    setMemberEmail("");
    setSelectedPlanId(plans[0]?.id ?? "");
    setFormError(null);
    setShowAddModal(true);
  };

  const openEditDialog = (member: Member) => {
    setManagedMember(null);
    setEditingMemberId(member.id);
    setMemberName(member.name);
    setMemberEmail(member.email);
    setSelectedPlanId(member.planId);
    setFormError(null);
    setShowAddModal(true);
  };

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
      const savedName = memberName.trim();
      const memberInput = { name: savedName, email: memberEmail, planId: selectedPlanId };
      if (editingMemberId) {
        await updateMember(editingMemberId, memberInput);
      } else {
        await createMember(memberInput);
      }
      setShowAddModal(false);
      setEditingMemberId(null);
      setSnackbar(editingMemberId ? `${savedName} updated.` : `${savedName} added to members.`);
      await refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save this member.");
    } finally {
      setSaving(false);
    }
  };

  const openMemberActions = (member: Member) => {
    setShowManageDialog(false);
    setManagedMember(member);
    setOperationError(null);
  };

  const renewSelectedMember = async () => {
    if (!managedMember) return;
    setSaving(true);
    setOperationError(null);
    try {
      await renewMembership(managedMember.id);
      setSnackbar(`${managedMember.name}'s membership renewed for 30 days.`);
      setManagedMember(null);
      await refresh();
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : "Could not renew this membership.");
    } finally {
      setSaving(false);
    }
  };

  const removeSelectedMember = async () => {
    if (!managedMember) return;
    setSaving(true);
    setOperationError(null);
    try {
      await deleteMember(managedMember.id);
      setSnackbar(`${managedMember.name} removed.`);
      setShowDeleteConfirm(false);
      setManagedMember(null);
      await refresh();
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : "Could not remove this member.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[commonStyles.page, isWide && commonStyles.pageWide]}
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          eyebrow="Directory"
          title="Members"
          subtitle={`${members.length} ${members.length === 1 ? "member" : "members"} enrolled in Pulse Club.`}
          action={
            <LiquidGlassButton
              accessibilityLabel="Manage members"
              icon="account-cog-outline"
              variant="primary"
              size="small"
              onPress={() => {
                setManageQuery("");
                setVisibleManageMemberCount(MEMBER_PAGE_SIZE);
                setShowManageDialog(true);
              }}
            >
              {isMobile ? "Manage" : "Manage members"}
            </LiquidGlassButton>
          }
        />

        {/* Toolbar */}
        <MotionFadeSlide delay={40} duration={motionDuration.medium2} offset={8}>
          <View style={styles.toolbar}>
            <SearchField
              value={query}
              onChangeText={(value) => {
                setQuery(value);
                setVisibleMemberCount(MEMBER_PAGE_SIZE);
              }}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}
            >
              <LiquidGlassContainer spacing={8} style={styles.filterGroup}>
                {filters.map((item) => (
                  <LiquidGlassChip
                    key={item}
                    label={`${item} · ${filterCounts[item]}`}
                    selected={filter === item}
                    onPress={() => {
                      setFilter(item);
                      setVisibleMemberCount(MEMBER_PAGE_SIZE);
                    }}
                  />
                ))}
              </LiquidGlassContainer>
            </ScrollView>
          </View>
        </MotionFadeSlide>

        <View style={styles.listHeader}>
          <Text variant="titleMedium" style={styles.listTitle}>
            {filter === "All" ? "All members" : `${filter} members`}
          </Text>
          <Text variant="labelMedium" style={styles.listCount}>
            {filteredMembers.length} shown
          </Text>
        </View>

        {/* Content */}
        {loading ? (
          <Panel style={styles.statePanel}>
            <ActivityIndicator color={colors.primary} size="large" />
          </Panel>
        ) : loadError ? (
          <Panel style={styles.statePanel}>
            <EmptyState
              icon="cloud-off-outline"
              title="Could not load members"
              description={loadError}
              actionLabel="Try again"
              onAction={() => void refresh()}
              tone="error"
            />
          </Panel>
        ) : !filteredMembers.length ? (
          <Panel style={styles.statePanel}>
            <EmptyState
              icon={members.length ? "magnify" : "account-plus-outline"}
              title={members.length ? "No matching members" : "No members yet"}
              description={
                members.length
                  ? "Try clearing your search or choosing a different status filter."
                  : "Open member management to add your first member or manage the directory."
              }
              actionLabel={members.length ? "Clear filters" : "Manage members"}
              onAction={
                members.length
                  ? () => {
                      setQuery("");
                      setFilter("All");
                      setVisibleMemberCount(MEMBER_PAGE_SIZE);
                    }
                  : () => setShowManageDialog(true)
              }
            />
          </Panel>
        ) : showTable ? (
          <MotionFadeSlide delay={90} duration={motionDuration.medium3} offset={10}>
            <Panel style={styles.tablePanel}>
              <DataTable>
                <DataTable.Header style={styles.tableHeader}>
                  <DataTable.Title style={styles.colMember}>Member</DataTable.Title>
                  <DataTable.Title style={styles.colPlan}>Plan</DataTable.Title>
                  <DataTable.Title style={styles.colStatus}>Status</DataTable.Title>
                  <DataTable.Title style={styles.colVisit}>Last visit</DataTable.Title>
                  <DataTable.Title numeric style={styles.colBilling}>
                    Next billing
                  </DataTable.Title>
                </DataTable.Header>

                {visibleMembers.map((member) => (
                  <DataTable.Row
                    key={member.id}
                    style={styles.tableRow}
                    onPress={() => openMemberActions(member)}
                  >
                    <DataTable.Cell style={styles.colMember}>
                      <View style={styles.tableMemberCell}>
                        <Avatar initials={member.initials} color={member.color} size={36} />
                        <View style={styles.tableMemberCopy}>
                          <Text variant="titleSmall" numberOfLines={1} style={styles.memberName}>
                            {member.name}
                          </Text>
                          <Text variant="bodySmall" numberOfLines={1} style={styles.memberEmail}>
                            {member.email}
                          </Text>
                        </View>
                      </View>
                    </DataTable.Cell>
                    <DataTable.Cell style={styles.colPlan}>
                      <Text variant="bodyMedium" style={styles.cellText}>
                        {member.plan}
                      </Text>
                    </DataTable.Cell>
                    <DataTable.Cell style={styles.colStatus}>
                      <StatusBadge status={member.status} />
                    </DataTable.Cell>
                    <DataTable.Cell style={styles.colVisit}>
                      <Text variant="bodySmall" style={styles.cellMuted}>
                        {member.lastVisit}
                      </Text>
                    </DataTable.Cell>
                    <DataTable.Cell numeric style={styles.colBilling}>
                      <Text variant="bodySmall" style={styles.cellText}>
                        {member.nextBilling}
                      </Text>
                    </DataTable.Cell>
                  </DataTable.Row>
                ))}
              </DataTable>
            </Panel>
          </MotionFadeSlide>
        ) : (
          <MotionFadeSlide delay={90} duration={motionDuration.medium3} offset={10}>
            <View style={styles.cardList}>
              {visibleMembers.map((member) => (
                <Panel key={member.id} style={styles.memberCard}>
                  <MemberRow
                    member={member}
                    showEmail
                    onPress={() => openMemberActions(member)}
                    trailing={<StatusBadge status={member.status} />}
                  />
                  <View style={styles.cardMetaRow}>
                    <View style={styles.cardMetaItem}>
                      <Text variant="labelSmall" style={styles.cardMetaLabel}>
                        Plan
                      </Text>
                      <Text variant="bodySmall" numberOfLines={1} style={styles.cardMetaValue}>
                        {member.plan}
                      </Text>
                    </View>
                    <View style={styles.cardMetaItem}>
                      <Text variant="labelSmall" style={styles.cardMetaLabel}>
                        Last visit
                      </Text>
                      <Text variant="bodySmall" numberOfLines={1} style={styles.cardMetaValue}>
                        {member.lastVisit}
                      </Text>
                    </View>
                    <View style={[styles.cardMetaItem, { alignItems: "flex-end" }]}>
                      <Text variant="labelSmall" style={styles.cardMetaLabel}>
                        Next billing
                      </Text>
                      <Text variant="bodySmall" numberOfLines={1} style={styles.cardMetaValue}>
                        {member.nextBilling}
                      </Text>
                    </View>
                  </View>
                </Panel>
              ))}
            </View>
          </MotionFadeSlide>
        )}

        {visibleMembers.length < filteredMembers.length ? (
          <View style={{ alignItems: "center", marginTop: 16 }}>
            <LiquidGlassButton
              size="small"
              variant="tinted"
              onPress={() =>
                setVisibleMemberCount((count) => count + MEMBER_PAGE_SIZE)
              }
            >
              Show more members
            </LiquidGlassButton>
          </View>
        ) : null}

        <View style={styles.note}>
          <MaterialCommunityIcons
            name="information-outline"
            size={16}
            color={colors.onSurfaceVariant}
          />
          <Text variant="bodySmall" style={styles.noteText}>
            New memberships default to a 30-day cycle. Status updates automatically from expiry date.
          </Text>
        </View>
      </ScrollView>

      <Portal>
        <Dialog
          visible={showManageDialog}
          onDismiss={() => setShowManageDialog(false)}
          style={styles.dialog}
        >
          <Dialog.Icon icon="account-cog-outline" color={colors.primary} />
          <Dialog.Title style={styles.dialogTitle}>Manage members</Dialog.Title>
          <Dialog.Content style={styles.manageContent}>
            <LiquidGlassButton
              icon="account-plus-outline"
              variant="primary"
              fullWidth
              onPress={() => {
                setShowManageDialog(false);
                openAddDialog();
              }}
            >
              Add member
            </LiquidGlassButton>
            {members.length ? (
              <>
                <SearchField
                  value={manageQuery}
                  onChangeText={(value) => {
                    setManageQuery(value);
                    setVisibleManageMemberCount(MEMBER_PAGE_SIZE);
                  }}
                  placeholder="Search members"
                />
                <ScrollView
                  style={styles.manageList}
                  showsVerticalScrollIndicator={false}
                >
                  {visibleManageMembers.map((member) => (
                    <View key={member.id} style={styles.manageMemberRow}>
                      <Avatar initials={member.initials} color={member.color} size={40} />
                      <View style={styles.manageMemberCopy}>
                        <Text variant="titleSmall" numberOfLines={1} style={styles.memberName}>
                          {member.name}
                        </Text>
                        <Text variant="bodySmall" numberOfLines={1} style={styles.memberEmail}>
                          {member.email}
                        </Text>
                        <Text variant="labelSmall" numberOfLines={1} style={styles.manageMemberMeta}>
                          {member.plan} · {member.status}
                        </Text>
                      </View>
                      <LiquidGlassButton
                        variant="tinted"
                        size="small"
                        onPress={() => openMemberActions(member)}
                      >
                        Manage
                      </LiquidGlassButton>
                    </View>
                  ))}
                  {visibleManageMembers.length < manageableMembers.length ? (
                    <LiquidGlassButton
                      size="small"
                      variant="tinted"
                      onPress={() =>
                        setVisibleManageMemberCount((count) => count + MEMBER_PAGE_SIZE)
                      }
                    >
                      Show more members
                    </LiquidGlassButton>
                  ) : null}
                </ScrollView>
              </>
            ) : (
              <Text variant="bodyMedium" style={styles.manageEmptyText}>
                No members yet. Add a member to get started.
              </Text>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <LiquidGlassButton variant="ghost" size="small" onPress={() => setShowManageDialog(false)}>
              Done
            </LiquidGlassButton>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={Boolean(managedMember) && !showDeleteConfirm}
          onDismiss={() => setManagedMember(null)}
          style={styles.dialog}
        >
          <Dialog.Icon icon="account-cog-outline" color={colors.primary} />
          <Dialog.Title style={styles.dialogTitle}>
            {managedMember?.name ?? "Manage member"}
          </Dialog.Title>
          <Dialog.Content style={styles.manageActions}>
            <Text variant="bodyMedium" style={styles.manageMemberMeta}>
              {managedMember ? `${managedMember.email} · ${managedMember.plan}` : ""}
            </Text>
            {operationError ? (
              <Text variant="bodySmall" style={styles.operationError}>
                {operationError}
              </Text>
            ) : null}
            <LiquidGlassButton
              icon="account-edit-outline"
              variant="glass"
              fullWidth
              disabled={saving}
              onPress={() => {
                if (managedMember) openEditDialog(managedMember);
              }}
            >
              Update details
            </LiquidGlassButton>
            <LiquidGlassButton
              icon="calendar-refresh"
              variant="tinted"
              fullWidth
              disabled={saving}
              loading={saving}
              onPress={() => void renewSelectedMember()}
            >
              Renew for 30 days
            </LiquidGlassButton>
            <LiquidGlassButton
              icon="delete-outline"
              variant="danger"
              fullWidth
              disabled={saving}
              onPress={() => {
                setOperationError(null);
                setShowDeleteConfirm(true);
              }}
            >
              Remove member
            </LiquidGlassButton>
          </Dialog.Content>
          <Dialog.Actions>
            <LiquidGlassButton variant="ghost" size="small" onPress={() => setManagedMember(null)}>
              Done
            </LiquidGlassButton>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={showDeleteConfirm}
          onDismiss={() => setShowDeleteConfirm(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitleLeft}>Remove member?</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <Text variant="bodyMedium" style={styles.manageMemberMeta}>
              Remove {managedMember?.name ?? "this member"} and permanently delete their check-in history?
            </Text>
            {operationError ? (
              <Text variant="bodySmall" style={styles.operationError}>
                {operationError}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions style={styles.dialogActionsRow}>
            <LiquidGlassButton
              variant="ghost"
              size="small"
              disabled={saving}
              onPress={() => setShowDeleteConfirm(false)}
            >
              Cancel
            </LiquidGlassButton>
            <LiquidGlassButton
              variant="danger"
              size="small"
              disabled={saving}
              loading={saving}
              onPress={() => void removeSelectedMember()}
            >
              Remove
            </LiquidGlassButton>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={showAddModal}
          onDismiss={() => {
            setShowAddModal(false);
            setEditingMemberId(null);
          }}
          style={styles.dialog}
        >
          <Dialog.Icon
            icon={editingMemberId ? "account-edit-outline" : "account-plus-outline"}
            color={colors.primary}
          />
          <Dialog.Title style={styles.dialogTitle}>
            {editingMemberId ? "Update member" : "Add a member"}
          </Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <TextInput
              label="Full name"
              mode="outlined"
              theme={inputTheme}
              value={memberName}
              onChangeText={setMemberName}
              autoComplete="name"
              left={<TextInput.Icon icon="account-outline" />}
              style={styles.dialogInput}
              outlineStyle={styles.inputOutline}
            />
            <TextInput
              label="Email address"
              mode="outlined"
              theme={inputTheme}
              value={memberEmail}
              onChangeText={setMemberEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              left={<TextInput.Icon icon="email-outline" />}
              style={styles.dialogInput}
              outlineStyle={styles.inputOutline}
            />
            <Text variant="labelLarge" style={styles.planLabel}>
              Membership plan
            </Text>
            <LiquidGlassContainer spacing={8} style={styles.planChoices}>
              {plans.map((plan) => (
                <LiquidGlassChip
                  key={plan.id}
                  label={`${plan.name} · ${plan.price}`}
                  selected={selectedPlanId === plan.id}
                  onPress={() => setSelectedPlanId(plan.id)}
                />
              ))}
              {!plans.length ? (
                <Text variant="bodySmall" style={styles.noPlansText}>
                  Add a plan in Supabase before creating a member.
                </Text>
              ) : null}
            </LiquidGlassContainer>
            {formError ? (
              <LiquidGlassSurface
                effect="clear"
                borderRadius={radius.small}
                tintColor={withAlpha(colors.error, mode === "dark" ? 0.22 : 0.12)}
                style={[styles.formErrorBox, { borderColor: withAlpha(colors.error, 0.35) }]}
              >
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.error}
                />
                <Text variant="bodySmall" style={styles.formError}>
                  {formError}
                </Text>
              </LiquidGlassSurface>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions style={styles.dialogActionsRow}>
            <LiquidGlassButton
              variant="ghost"
              size="small"
              onPress={() => {
                setShowAddModal(false);
                setEditingMemberId(null);
              }}
            >
              Cancel
            </LiquidGlassButton>
            <LiquidGlassButton
              variant="primary"
              size="small"
              disabled={saving || !plans.length}
              loading={saving}
              onPress={() => void saveMember()}
            >
              {editingMemberId ? "Save changes" : "Save member"}
            </LiquidGlassButton>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar
        visible={Boolean(snackbar)}
        onDismiss={() => setSnackbar(null)}
        duration={3200}
        action={{ label: "Dismiss", onPress: () => setSnackbar(null) }}
      >
        {snackbar}
      </Snackbar>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette, mode: ThemeMode) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "transparent",
    },
    toolbar: {
      gap: 12,
    },
    filters: {
      paddingRight: 16,
    },
    filterGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    listHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    listTitle: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    listCount: {
      color: palette.onSurfaceVariant,
    },
    statePanel: {
      paddingVertical: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    tablePanel: {
      padding: 0,
    },
    tableHeader: {
      backgroundColor: withAlpha(palette.onSurface, mode === "dark" ? 0.05 : 0.03),
      borderBottomColor: palette.outlineVariant,
    },
    tableRow: {
      minHeight: 64,
      borderBottomColor: palette.outlineVariant,
    },
    colMember: {
      flex: 2.2,
      paddingVertical: 8,
    },
    colPlan: {
      flex: 1,
    },
    colStatus: {
      flex: 1,
    },
    colVisit: {
      flex: 1.1,
    },
    colBilling: {
      flex: 1,
    },
    tableMemberCell: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    tableMemberCopy: {
      flex: 1,
      minWidth: 0,
    },
    memberName: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    memberEmail: {
      color: palette.onSurfaceVariant,
    },
    cellText: {
      color: palette.onSurface,
    },
    cellMuted: {
      color: palette.onSurfaceVariant,
    },
    cardList: {
      gap: 12,
    },
    memberCard: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 14,
    },
    cardMetaRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingTop: 12,
      gap: 12,
    },
    cardMetaItem: {
      gap: 2,
      flex: 1,
      minWidth: 0,
    },
    cardMetaLabel: {
      color: palette.onSurfaceVariant,
    },
    cardMetaValue: {
      color: palette.onSurface,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    note: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 4,
    },
    noteText: {
      color: palette.onSurfaceVariant,
      flex: 1,
    },
    dialog: {
      width: "92%",
      maxWidth: 480,
      alignSelf: "center",
      backgroundColor: palette.surfaceContainerLowest,
      borderRadius: radius.large,
      borderWidth: Platform.OS === "web" ? StyleSheet.hairlineWidth : 1,
      ...(Platform.OS === "web" ? { borderTopColor: palette.glassBorderTop } : undefined),
      borderColor: palette.outlineVariant,
      ...glassElevation(mode, 3),
      ...webBackdropBlur(26),
    },
    dialogTitle: {
      textAlign: "center",
      color: palette.onSurface,
      fontWeight: "600",
    },
    dialogTitleLeft: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    dialogContent: {
      gap: 14,
    },
    dialogActionsRow: {
      gap: 8,
      paddingHorizontal: 18,
      paddingBottom: 16,
    },
    dialogInput: {
      backgroundColor: palette.surfaceContainerLowest,
    },
    manageContent: {
      gap: 12,
    },
    manageList: {
      maxHeight: 380,
    },
    manageMemberRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: palette.outlineVariant,
    },
    manageMemberCopy: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    manageMemberMeta: {
      color: palette.onSurfaceVariant,
    },
    manageEmptyText: {
      color: palette.onSurfaceVariant,
      paddingVertical: 12,
    },
    manageActions: {
      gap: 10,
    },
    operationError: {
      color: palette.error,
    },
    inputOutline: {
      borderRadius: radius.control,
    },
    planLabel: {
      color: palette.onSurfaceVariant,
      marginTop: 4,
    },
    planChoices: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    noPlansText: {
      color: palette.onSurfaceVariant,
    },
    formErrorBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 10,
    },
    formError: {
      flex: 1,
      color: palette.error,
    },
  });
