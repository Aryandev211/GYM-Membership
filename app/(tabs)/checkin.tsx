import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, MemberRow, PageHeader, Panel, SearchField, SectionHeading, StatusBadge } from "../../src/components";
import { createCheckIn, getCheckInsSince, getMembers } from "../../src/backend";
import { Member } from "../../src/data";
import { colors, commonStyles, radius } from "../../src/theme";

export default function CheckInScreen() {
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [checkedIn, setCheckedIn] = useState<string[]>([]);
  const [checkInCount, setCheckInCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const [nextMembers, todayCheckIns] = await Promise.all([
        getMembers(),
        getCheckInsSince(startOfToday),
      ]);
      setMembers(nextMembers);
      setCheckInCount(todayCheckIns.length);
      setCheckedIn([...new Set(todayCheckIns.map((checkIn) => checkIn.member_id))]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load check-ins.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  const availableMembers = useMemo(
    () =>
      members.filter(
        (member) =>
          member.status !== "Expired" &&
          `${member.name} ${member.plan}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [query],
  );

  const checkIn = async (id: string) => {
    setSavingMemberId(id);
    setError(null);
    try {
      await createCheckIn(id);
      await refresh();
    } catch (checkInError) {
      setError(checkInError instanceof Error ? checkInError.message : "Could not check in this member.");
    } finally {
      setSavingMemberId(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
    <ScrollView contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <PageHeader eyebrow="WELCOME IN" title="Check-in" subtitle="Find a member and get them moving." />

      <Panel style={styles.counterCard}>
        <View style={styles.counterIcon}><Ionicons name="people" size={21} color={colors.accent} /></View>
        <View style={styles.counterCopy}>
          <Text style={styles.counterNumber}>{checkInCount}</Text>
          <Text style={styles.counterLabel}>CHECK-INS TODAY</Text>
        </View>
        <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>OPEN</Text></View>
      </Panel>

      <View style={styles.scannerCard}>
        <Text style={styles.scannerEyebrow}>FAST ENTRY</Text>
        <View style={styles.scannerIcon}><Ionicons name="qr-code-outline" size={29} color={colors.accent} /></View>
        <Text style={styles.scannerTitle}>Scan a membership pass</Text>
        <Text style={styles.scannerSubtitle}>Check a member in with their personal QR code.</Text>
        <TouchableOpacity style={[styles.scannerButton, styles.scannerButtonDisabled]} disabled activeOpacity={0.8}>
          <Ionicons name="scan-outline" size={17} color={colors.background} />
          <Text style={styles.scannerButtonText}>Open QR scanner</Text>
        </TouchableOpacity>
      </View>

      <View style={commonStyles.section}>
        <SectionHeading title="Manual check-in" />
        <SearchField value={query} onChangeText={setQuery} placeholder="Search by member name" />
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        <View style={styles.memberList}>
          {loading ? <ActivityIndicator color={colors.accent} style={styles.loading} /> : null}
          {!loading && !error && !availableMembers.length ? <Text style={styles.emptyCopy}>No eligible members found.</Text> : null}
          {!loading && availableMembers.map((member) => {
            const isCheckedIn = checkedIn.includes(member.id);
            return (
              <Panel key={member.id} style={styles.memberCard}>
                <MemberRow member={member} trailing={<StatusBadge status={member.status} />} />
                <View style={styles.checkinFooter}>
                  <Text style={styles.planText}>{member.plan} plan</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    disabled={isCheckedIn || savingMemberId === member.id}
                    onPress={() => void checkIn(member.id)}
                    style={[styles.checkButton, isCheckedIn && styles.checkedButton, savingMemberId === member.id && styles.checkButtonDisabled]}
                  >
                    {savingMemberId === member.id
                      ? <ActivityIndicator color={colors.accent} size="small" />
                      : <Ionicons name={isCheckedIn ? "checkmark" : "add"} size={16} color={isCheckedIn ? colors.accent : colors.background} />}
                    <Text style={[styles.checkButtonText, isCheckedIn && styles.checkedButtonText]}>
                      {isCheckedIn ? "Checked in" : "Check in"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </Panel>
            );
          })}
        </View>
      </View>

      <View style={commonStyles.section}>
        <SectionHeading title="Checked in today" action={`${checkedIn.length} members`} />
        <Panel style={styles.currentPanel}>
          {!checkedIn.length ? <Text style={styles.emptyCopy}>No member check-ins recorded today.</Text> : null}
          {members.filter((member) => checkedIn.includes(member.id)).map((member) => (
            <View key={member.id} style={styles.currentRow}>
              <Avatar initials={member.initials} color={member.color} size={38} />
              <View style={styles.currentInfo}>
                <Text style={styles.currentName}>{member.name}</Text>
                <Text style={styles.currentTime}>{member.lastVisit}</Text>
              </View>
              <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
            </View>
          ))}
        </Panel>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  counterCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.surfaceRaised, borderRadius: 22, paddingVertical: 15 },
  counterIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.accentDark, alignItems: "center", justifyContent: "center" },
  counterCopy: { flex: 1, gap: 3 },
  counterNumber: { color: colors.text, fontSize: 25, fontWeight: "800", letterSpacing: -0.6 },
  counterLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  livePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.accentDark },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  liveText: { color: colors.accent, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  scannerCard: { overflow: "hidden", alignItems: "center", paddingHorizontal: 24, paddingVertical: 25, borderWidth: 1, borderColor: colors.border, borderRadius: 25, backgroundColor: colors.surface, gap: 11 },
  scannerEyebrow: { alignSelf: "stretch", color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1.1 },
  scannerIcon: { width: 66, height: 66, borderRadius: 22, backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: 1, alignItems: "center", justifyContent: "center", marginVertical: 3 },
  scannerTitle: { color: colors.text, fontSize: 19, fontWeight: "800", letterSpacing: -0.4, marginTop: 2 },
  scannerSubtitle: { color: colors.muted, fontSize: 12, textAlign: "center", lineHeight: 18, maxWidth: 260 },
  scannerButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 20, paddingVertical: 12, marginTop: 5 },
  scannerButtonText: { color: colors.background, fontSize: 12, fontWeight: "800" },
  scannerButtonDisabled: { opacity: 0.55 },
  memberList: { gap: 10 },
  memberCard: { padding: 13, borderRadius: 24 },
  checkinFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 11, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  planText: { color: colors.muted, fontSize: 11 },
  checkButton: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.accent, paddingHorizontal: 11, paddingVertical: 8, borderRadius: radius.pill },
  checkedButton: { backgroundColor: colors.accentDark },
  checkButtonText: { color: colors.background, fontSize: 11, fontWeight: "800" },
  checkedButtonText: { color: colors.accent },
  checkButtonDisabled: { opacity: 0.65 },
  currentPanel: { paddingHorizontal: 14, paddingVertical: 2 },
  currentRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 11, borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
  currentInfo: { flex: 1, gap: 4 },
  currentName: { color: colors.text, fontSize: 13, fontWeight: "700" },
  currentTime: { color: colors.muted, fontSize: 10 },
  loading: { paddingVertical: 24 },
  emptyCopy: { color: colors.muted, fontSize: 12, textAlign: "center", paddingVertical: 14 },
  errorText: { color: colors.red, fontSize: 12, lineHeight: 18 },
});
