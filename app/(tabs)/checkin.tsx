import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Button, Text } from "react-native-paper";
import { Avatar, MemberRow, PageHeader, Panel, SearchField, SectionHeading, StatusBadge } from "../../src/components";
import { createCheckIn, getCheckInsSince, getMembers } from "../../src/backend";
import { Member } from "../../src/data";
import { createCommonStyles, Palette, radius } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CheckInScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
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
        <View style={styles.counterIcon}><MaterialCommunityIcons name="account-group" size={21} color={colors.primary} /></View>
        <View style={styles.counterCopy}>
          <Text style={styles.counterNumber}>{checkInCount}</Text>
          <Text style={styles.counterLabel}>CHECK-INS TODAY</Text>
        </View>
        <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>OPEN</Text></View>
      </Panel>

      <Panel style={styles.scannerCard}>
        <Text style={styles.scannerEyebrow}>FAST ENTRY</Text>
        <View style={styles.scannerIcon}><MaterialCommunityIcons name="qrcode-scan" size={29} color={colors.primary} /></View>
        <Text style={styles.scannerTitle}>Scan a membership pass</Text>
        <Text style={styles.scannerSubtitle}>Check a member in with their personal QR code.</Text>
        <Button icon="qrcode-scan" mode="contained" disabled>
          QR scanning unavailable
        </Button>
      </Panel>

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
                  <Button
                    disabled={isCheckedIn || savingMemberId === member.id}
                    onPress={() => void checkIn(member.id)}
                    mode={isCheckedIn ? "contained-tonal" : "contained"}
                    loading={savingMemberId === member.id}
                  >
                    {isCheckedIn ? "Checked in" : "Check in"}
                  </Button>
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
              <MaterialCommunityIcons name="check-circle" size={20} color={colors.primary} />
            </View>
          ))}
        </Panel>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  counterCard: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 15, borderRadius: 23 },
  counterIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: palette.primaryContainer, borderColor: palette.outlineVariant, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  counterCopy: { flex: 1, gap: 3 },
  counterNumber: { color: palette.text, fontSize: 25, fontWeight: "600", letterSpacing: -0.6 },
  counterLabel: { color: palette.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.5 },
  livePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: palette.primaryContainer },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.primary },
  liveText: { color: palette.onPrimaryContainer, fontSize: 9, fontWeight: "600", letterSpacing: 0.5 },
  scannerCard: { alignItems: "center", paddingHorizontal: 24, paddingVertical: 24, gap: 11, borderRadius: 25 },
  scannerEyebrow: { alignSelf: "stretch", color: palette.muted, fontSize: 10, fontWeight: "600", letterSpacing: 0.5 },
  scannerIcon: { width: 66, height: 66, borderRadius: 22, backgroundColor: palette.secondaryContainer, borderColor: palette.outlineVariant, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center", marginVertical: 3 },
  scannerTitle: { color: palette.text, fontSize: 19, fontWeight: "600", marginTop: 2 },
  scannerSubtitle: { color: palette.muted, fontSize: 12, textAlign: "center", lineHeight: 18, maxWidth: 260 },
  memberList: { gap: 10 },
  memberCard: { padding: 15, borderRadius: 24 },
  checkinFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 11, borderTopColor: palette.outlineVariant, borderTopWidth: StyleSheet.hairlineWidth },
  planText: { color: palette.muted, fontSize: 11 },
  currentPanel: { paddingHorizontal: 14, paddingVertical: 2 },
  currentRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 11, borderBottomColor: palette.outlineVariant, borderBottomWidth: StyleSheet.hairlineWidth },
  currentInfo: { flex: 1, gap: 4 },
  currentName: { color: palette.text, fontSize: 13, fontWeight: "600" },
  currentTime: { color: palette.muted, fontSize: 10 },
  loading: { paddingVertical: 24 },
  emptyCopy: { color: palette.muted, fontSize: 12, textAlign: "center", paddingVertical: 14 },
  errorText: { color: palette.error, fontSize: 12, lineHeight: 18 },
});
