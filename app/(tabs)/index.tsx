import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Avatar, IconButton, MemberRow, PageHeader, Panel, SectionHeading, StatusBadge } from "../../src/components";
import { members } from "../../src/data";
import { colors, commonStyles, radius } from "../../src/theme";

const week = [
  { day: "M", height: 45 },
  { day: "T", height: 68 },
  { day: "W", height: 56 },
  { day: "T", height: 86 },
  { day: "F", height: 62 },
  { day: "S", height: 100, active: true },
  { day: "S", height: 40 },
];

export default function OverviewScreen() {
  const router = useRouter();
  const recentMembers = members.slice(0, 3);
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date()).toUpperCase();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.brandRow}>
        <View style={styles.brand}>
          <View style={styles.brandMark}><Ionicons name="barbell" size={19} color={colors.background} /></View>
          <View>
            <Text style={styles.brandName}>PULSE</Text>
            <Text style={styles.brandCaption}>CLUB MANAGEMENT</Text>
          </View>
        </View>
        <TouchableOpacity accessibilityLabel="Owner profile" style={styles.profileButton}>
          <Avatar initials="AJ" color="#59664f" size={40} />
          <View style={styles.onlineDot} />
        </TouchableOpacity>
      </View>

      <PageHeader eyebrow={todayLabel} title="Good morning, Alex" subtitle="Here's what's happening at your club today." />

      <View style={styles.statGrid}>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>TOTAL MEMBERS</Text>
            <Ionicons name="people-outline" size={18} color={colors.accent} />
          </View>
          <Text style={styles.statValue}>246</Text>
          <View style={styles.statFoot}>
            <Ionicons name="trending-up" size={13} color={colors.accent} />
            <Text style={styles.statTrend}>12 new this month</Text>
          </View>
        </Panel>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>CHECK-INS TODAY</Text>
            <Ionicons name="scan-outline" size={18} color={colors.orange} />
          </View>
          <Text style={styles.statValue}>38</Text>
          <View style={styles.statFoot}>
            <Text style={styles.statTrendMuted}>Peak hour</Text>
            <Text style={styles.statPeak}>6–8 AM</Text>
          </View>
        </Panel>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>MONTHLY REVENUE</Text>
            <Ionicons name="wallet-outline" size={18} color={colors.blue} />
          </View>
          <Text style={styles.statValue}>$12.8k</Text>
          <View style={styles.statFoot}>
            <Ionicons name="trending-up" size={13} color={colors.accent} />
            <Text style={styles.statTrend}>8.4% vs last month</Text>
          </View>
        </Panel>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>NEEDS ATTENTION</Text>
            <Ionicons name="alert-circle-outline" size={18} color={colors.orange} />
          </View>
          <Text style={styles.statValue}>08</Text>
          <View style={styles.statFoot}>
            <Text style={styles.statTrendMuted}>Memberships expiring</Text>
          </View>
        </Panel>
      </View>

      <View style={commonStyles.section}>
        <SectionHeading title="Club activity" action="This week" />
        <Panel style={styles.chartPanel}>
          <View style={styles.chartSummary}>
            <View>
              <Text style={styles.chartValue}>1,284</Text>
              <Text style={styles.chartCaption}>visits this week</Text>
            </View>
            <View style={styles.chartChange}>
              <Ionicons name="arrow-up" size={12} color={colors.accent} />
              <Text style={styles.chartChangeText}>12%</Text>
            </View>
          </View>
          <View style={styles.chart}>
            {week.map((item, index) => (
              <View key={`${item.day}-${index}`} style={styles.chartColumn}>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { height: `${item.height}%` }, item.active && styles.barActive]} />
                </View>
                <Text style={[styles.chartDay, item.active && styles.chartDayActive]}>{item.day}</Text>
              </View>
            ))}
          </View>
        </Panel>
      </View>

      <View style={commonStyles.section}>
        <SectionHeading title="Recent members" action="View all" onAction={() => router.push("/(tabs)/members")} />
        <Panel style={styles.memberPanel}>
          {recentMembers.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              trailing={<StatusBadge status={member.status} />}
            />
          ))}
        </Panel>
      </View>

      <TouchableOpacity style={styles.quickAction} onPress={() => router.push("/(tabs)/checkin")}>
        <View style={styles.quickIcon}><Ionicons name="scan-outline" size={20} color={colors.background} /></View>
        <View style={styles.quickCopy}>
          <Text style={styles.quickTitle}>Quick check-in</Text>
          <Text style={styles.quickSubtitle}>Check a member into the club</Text>
        </View>
        <Ionicons name="arrow-forward" size={18} color={colors.background} />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  brandRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  brandName: { color: colors.text, fontSize: 15, fontWeight: "900", letterSpacing: 2 },
  brandCaption: { color: colors.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1 },
  profileButton: { position: "relative" },
  onlineDot: { position: "absolute", width: 10, height: 10, borderRadius: 5, right: 0, bottom: 0, backgroundColor: colors.accent, borderColor: colors.background, borderWidth: 2 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  statCard: { width: "48%", flexGrow: 1, minHeight: 142, padding: 15, justifyContent: "space-between" },
  statTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statLabel: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.7 },
  statValue: { color: colors.text, fontSize: 28, fontWeight: "800", letterSpacing: -1 },
  statFoot: { flexDirection: "row", alignItems: "center", gap: 5 },
  statTrend: { color: colors.accent, fontSize: 10, fontWeight: "600" },
  statTrendMuted: { color: colors.muted, fontSize: 10 },
  statPeak: { color: colors.orange, fontSize: 10, fontWeight: "700" },
  chartPanel: { paddingBottom: 14 },
  chartSummary: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  chartValue: { color: colors.text, fontSize: 25, fontWeight: "800", letterSpacing: -0.7 },
  chartCaption: { color: colors.muted, fontSize: 12, marginTop: 2 },
  chartChange: { flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: colors.accentDark, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 5 },
  chartChangeText: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  chart: { height: 118, flexDirection: "row", gap: 12, marginTop: 18 },
  chartColumn: { flex: 1, alignItems: "center", gap: 8 },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end", backgroundColor: "#1b241d", borderRadius: 8, overflow: "hidden" },
  bar: { width: "100%", borderRadius: 8, backgroundColor: "#45543d" },
  barActive: { backgroundColor: colors.accent },
  chartDay: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  chartDayActive: { color: colors.accent },
  memberPanel: { paddingHorizontal: 14, paddingVertical: 2 },
  quickAction: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 20, backgroundColor: colors.accent },
  quickIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: "rgba(11,16,13,0.1)", alignItems: "center", justifyContent: "center" },
  quickCopy: { flex: 1, gap: 3 },
  quickTitle: { color: colors.background, fontSize: 14, fontWeight: "800" },
  quickSubtitle: { color: "#43532a", fontSize: 11, fontWeight: "600" },
});
