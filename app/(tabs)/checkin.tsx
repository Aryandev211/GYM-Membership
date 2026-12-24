import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Avatar, MemberRow, PageHeader, Panel, SearchField, SectionHeading, StatusBadge } from "../../src/components";
import { members } from "../../src/data";
import { colors, commonStyles, radius } from "../../src/theme";

export default function CheckInScreen() {
  const [query, setQuery] = useState("");
  const [checkedIn, setCheckedIn] = useState<string[]>(["1", "2"]);
  const availableMembers = useMemo(
    () =>
      members.filter(
        (member) =>
          member.status !== "Expired" &&
          `${member.name} ${member.plan}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [query],
  );

  const toggleCheckIn = (id: string) => {
    setCheckedIn((current) => current.includes(id) ? current.filter((memberId) => memberId !== id) : [id, ...current]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <PageHeader eyebrow="WELCOME IN" title="Check-in" subtitle="Find a member and get them moving." />

      <Panel style={styles.counterCard}>
        <View style={styles.counterIcon}><Ionicons name="people" size={22} color={colors.background} /></View>
        <View style={styles.counterCopy}>
          <Text style={styles.counterNumber}>38</Text>
          <Text style={styles.counterLabel}>members checked in today</Text>
        </View>
        <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>LIVE</Text></View>
      </Panel>

      <View style={styles.scannerCard}>
        <View style={styles.scannerDecoration} />
        <View style={styles.scannerIcon}><Ionicons name="scan-outline" size={30} color={colors.accent} /></View>
        <Text style={styles.scannerTitle}>Scan member pass</Text>
        <Text style={styles.scannerSubtitle}>QR scanning can be connected when your backend is ready.</Text>
        <TouchableOpacity
          style={styles.scannerButton}
          activeOpacity={0.8}
          onPress={() => Alert.alert("Scanner unavailable", "QR scanning can be added when the membership backend is connected.")}
        >
          <Ionicons name="qr-code-outline" size={17} color={colors.background} />
          <Text style={styles.scannerButtonText}>Open scanner</Text>
        </TouchableOpacity>
      </View>

      <View style={commonStyles.section}>
        <SectionHeading title="Or check in manually" />
        <SearchField value={query} onChangeText={setQuery} placeholder="Search by member name" />
        <View style={styles.memberList}>
          {availableMembers.map((member) => {
            const isCheckedIn = checkedIn.includes(member.id);
            return (
              <Panel key={member.id} style={styles.memberCard}>
                <MemberRow member={member} trailing={<StatusBadge status={member.status} />} />
                <View style={styles.checkinFooter}>
                  <Text style={styles.planText}>{member.plan} plan</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => toggleCheckIn(member.id)}
                    style={[styles.checkButton, isCheckedIn && styles.checkedButton]}
                  >
                    <Ionicons name={isCheckedIn ? "checkmark" : "add"} size={16} color={isCheckedIn ? colors.accent : colors.background} />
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
        <SectionHeading title="Checked in now" action={`${checkedIn.length} members`} />
        <Panel style={styles.currentPanel}>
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
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  counterCard: { flexDirection: "row", alignItems: "center", gap: 13 },
  counterIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  counterCopy: { flex: 1, gap: 2 },
  counterNumber: { color: colors.text, fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  counterLabel: { color: colors.muted, fontSize: 11 },
  livePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.accentDark },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  liveText: { color: colors.accent, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  scannerCard: { overflow: "hidden", alignItems: "center", paddingHorizontal: 24, paddingVertical: 23, borderWidth: 1, borderColor: "#354232", borderRadius: 23, backgroundColor: "#151e16", gap: 9 },
  scannerDecoration: { position: "absolute", width: 170, height: 170, borderRadius: 85, top: -111, right: -55, backgroundColor: "#1c2a18" },
  scannerIcon: { width: 58, height: 58, borderRadius: 20, backgroundColor: colors.accentDark, alignItems: "center", justifyContent: "center" },
  scannerTitle: { color: colors.text, fontSize: 18, fontWeight: "800", marginTop: 3 },
  scannerSubtitle: { color: colors.muted, fontSize: 12, textAlign: "center", lineHeight: 18 },
  scannerButton: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, marginTop: 5 },
  scannerButtonText: { color: colors.background, fontSize: 12, fontWeight: "800" },
  memberList: { gap: 10 },
  memberCard: { padding: 13 },
  checkinFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 11, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  planText: { color: colors.muted, fontSize: 11 },
  checkButton: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.accent, paddingHorizontal: 11, paddingVertical: 8, borderRadius: radius.pill },
  checkedButton: { backgroundColor: colors.accentDark },
  checkButtonText: { color: colors.background, fontSize: 11, fontWeight: "800" },
  checkedButtonText: { color: colors.accent },
  currentPanel: { paddingHorizontal: 14, paddingVertical: 2 },
  currentRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 11, borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
  currentInfo: { flex: 1, gap: 4 },
  currentName: { color: colors.text, fontSize: 13, fontWeight: "700" },
  currentTime: { color: colors.muted, fontSize: 10 },
});
