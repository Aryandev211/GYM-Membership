import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, MemberRow, PageHeader, Panel, SectionHeading, StatusBadge } from "../../src/components";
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
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
    <ScrollView contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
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

      <PageHeader eyebrow={todayLabel} title="Good morning, Alex" subtitle="Your club, at a glance." />

      <Panel style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroLabelWrap}>
            <View style={styles.heroDot} />
            <Text style={styles.heroLabel}>TOTAL MEMBERS</Text>
          </View>
          <Ionicons name="people" size={19} color={colors.background} />
        </View>
        <View style={styles.heroMetric}>
          <Text style={styles.heroValue}>246</Text>
          <View style={styles.heroGrowth}>
            <Ionicons name="trending-up" size={14} color={colors.background} />
            <Text style={styles.heroGrowthText}>+12 this month</Text>
          </View>
        </View>
        <View style={styles.heroProgressTrack}>
          <View style={styles.heroProgressFill} />
        </View>
        <Text style={styles.heroFootnote}>Membership is up 8.4% from last month</Text>
      </Panel>

      <View style={styles.statGrid}>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>CHECK-INS</Text>
            <Ionicons name="scan-outline" size={18} color={colors.orange} />
          </View>
          <Text style={styles.statValue}>38</Text>
          <View style={styles.statFoot}>
            <Text style={styles.statTrendMuted}>Today</Text>
          </View>
        </Panel>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>REVENUE</Text>
            <Ionicons name="wallet-outline" size={18} color={colors.blue} />
          </View>
          <Text style={styles.statValue}>$12.8k</Text>
          <View style={styles.statFoot}>
            <Ionicons name="trending-up" size={13} color={colors.accent} />
            <Text style={styles.statTrend}>This month</Text>
          </View>
        </Panel>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>EXPIRING</Text>
            <Ionicons name="alert-circle-outline" size={18} color={colors.orange} />
          </View>
          <Text style={styles.statValue}>08</Text>
          <View style={styles.statFoot}>
            <Text style={styles.statTrendMuted}>Next 7 days</Text>
          </View>
        </Panel>
      </View>

      <View style={commonStyles.section}>
        <SectionHeading title="Club activity" action="This week" />
        <Panel style={styles.chartPanel}>
          <View style={styles.chartSummary}>
            <View>
              <Text style={styles.chartValue}>1,284</Text>
              <Text style={styles.chartCaption}>total visits this week</Text>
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
          <Text style={styles.quickTitle}>Check in a member</Text>
          <Text style={styles.quickSubtitle}>Search or scan their membership pass</Text>
        </View>
        <Ionicons name="arrow-forward" size={18} color={colors.background} />
      </TouchableOpacity>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  brandRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  brandName: { color: colors.text, fontSize: 15, fontWeight: "900", letterSpacing: 2 },
  brandCaption: { color: colors.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1 },
  profileButton: { position: "relative" },
  onlineDot: { position: "absolute", width: 10, height: 10, borderRadius: 5, right: 0, bottom: 0, backgroundColor: colors.accent, borderColor: colors.background, borderWidth: 2 },
  heroCard: { backgroundColor: colors.accent, borderColor: colors.accent, padding: 21, gap: 14 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroLabelWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#385222" },
  heroLabel: { color: "#334424", fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  heroMetric: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  heroValue: { color: colors.background, fontSize: 52, lineHeight: 56, fontWeight: "800", letterSpacing: -2.5 },
  heroGrowth: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: "rgba(13,16,14,0.12)" },
  heroGrowthText: { color: colors.background, fontSize: 10, fontWeight: "800" },
  heroProgressTrack: { height: 5, borderRadius: radius.pill, backgroundColor: "rgba(13,16,14,0.13)", overflow: "hidden" },
  heroProgressFill: { width: "76%", height: "100%", borderRadius: radius.pill, backgroundColor: "#41592b" },
  heroFootnote: { color: "#40532b", fontSize: 11, fontWeight: "600" },
  statGrid: { flexDirection: "row", gap: 9 },
  statCard: { flex: 1, minHeight: 112, padding: 12, justifyContent: "space-between" },
  statTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 4 },
  statLabel: { color: colors.muted, fontSize: 8, fontWeight: "800", letterSpacing: 0.55 },
  statValue: { color: colors.text, fontSize: 21, fontWeight: "800", letterSpacing: -0.8 },
  statFoot: { flexDirection: "row", alignItems: "center", gap: 5 },
  statTrend: { color: colors.accent, fontSize: 9, fontWeight: "600" },
  statTrendMuted: { color: colors.muted, fontSize: 9 },
  chartPanel: { paddingBottom: 16, backgroundColor: colors.surfaceRaised },
  chartSummary: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  chartValue: { color: colors.text, fontSize: 25, fontWeight: "800", letterSpacing: -0.7 },
  chartCaption: { color: colors.muted, fontSize: 12, marginTop: 2 },
  chartChange: { flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: colors.accentDark, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 5 },
  chartChangeText: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  chart: { height: 126, flexDirection: "row", gap: 10, marginTop: 20 },
  chartColumn: { flex: 1, alignItems: "center", gap: 8 },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end", backgroundColor: "#2b342d", borderRadius: 7, overflow: "hidden" },
  bar: { width: "100%", borderRadius: 7, backgroundColor: "#66745c" },
  barActive: { backgroundColor: colors.accent },
  chartDay: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  chartDayActive: { color: colors.accent },
  memberPanel: { paddingHorizontal: 15, paddingVertical: 3 },
  quickAction: { flexDirection: "row", alignItems: "center", gap: 13, padding: 12, paddingRight: 18, borderRadius: radius.card, backgroundColor: colors.accent },
  quickIcon: { width: 44, height: 44, borderRadius: 16, backgroundColor: "#b6df5e", alignItems: "center", justifyContent: "center" },
  quickCopy: { flex: 1, gap: 4 },
  quickTitle: { color: colors.background, fontSize: 14, fontWeight: "800" },
  quickSubtitle: { color: "#40532b", fontSize: 11, fontWeight: "600" },
});
