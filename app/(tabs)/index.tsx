import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, IconButton, Text, TouchableRipple } from "react-native-paper";
import { MemberRow, PageHeader, Panel, SectionHeading, StatusBadge } from "../../src/components";
import { CheckIn, getCheckInsSince, getMembers } from "../../src/backend";
import { useAuth } from "../../src/auth";
import { Member } from "../../src/data";
import { createCommonStyles, Palette, radius } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function OverviewScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { signOut } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const recentMembers = members.slice(0, 3);
  const todayCheckIns = checkIns.filter((checkIn) => new Date(checkIn.checked_in_at).toDateString() === new Date().toDateString()).length;
  const dueSoon = members.filter((member) => member.status === "Due soon").length;
  const activeMembers = members.filter((member) => member.status === "Active").length;
  const week = useMemo(() => {
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(today.getDate() - (6 - index));
      const count = checkIns.filter((checkIn) => new Date(checkIn.checked_in_at).toDateString() === date.toDateString()).length;
      return {
        day: new Intl.DateTimeFormat("en-US", { weekday: "narrow" }).format(date),
        count,
        active: index === 6,
      };
    });
    const maxCount = Math.max(1, ...days.map((day) => day.count));
    return days.map((day) => ({
      ...day,
      height: day.count ? Math.max(12, Math.round((day.count / maxCount) * 100)) : 8,
    }));
  }, [checkIns]);
  const weekTotal = week.reduce((total, item) => total + item.count, 0);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    const startOfWeek = new Date();
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(startOfWeek.getDate() - 6);
    try {
      const [nextMembers, nextCheckIns] = await Promise.all([
        getMembers(),
        getCheckInsSince(startOfWeek),
      ]);
      setMembers(nextMembers);
      setCheckIns(nextCheckIns);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your club data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  const handleSignOut = () => {
    Alert.alert("Sign out", "Sign out of your gym admin account?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => {
          void signOut().then(() => router.replace("/login")).catch((signOutError: unknown) => {
            Alert.alert("Sign out failed", signOutError instanceof Error ? signOutError.message : "Please try again.");
          });
        },
      },
    ]);
  };

  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date()).toUpperCase();

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
    <ScrollView contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <PageHeader
        eyebrow={todayLabel}
        title="Your club"
        subtitle="Membership and attendance at a glance."
        action={
          <IconButton
            accessibilityLabel="Sign out"
            icon="account-circle-outline"
            mode="outlined"
            size={24}
            onPress={handleSignOut}
            style={styles.profileButton}
          />
        }
      />

      {error ? (
        <Panel style={styles.errorCard}>
          <MaterialCommunityIcons name="alert-outline" size={18} color={colors.red} />
          <Text style={styles.errorText}>{error}</Text>
        </Panel>
      ) : null}
      {loading ? (
        <Panel style={styles.loadingCard}>
          <ActivityIndicator color={colors.accent} size="small" />
          <Text style={styles.loadingText}>Syncing club activity</Text>
        </Panel>
      ) : null}

      <Panel style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroLabelWrap}>
            <View style={styles.heroDot} />
            <Text style={styles.heroLabel}>TOTAL MEMBERS</Text>
          </View>
          <MaterialCommunityIcons name="account-group" size={19} color={colors.onPrimaryContainer} />
        </View>
        <View style={styles.heroMetric}>
          <Text style={styles.heroValue}>{members.length}</Text>
          <View style={styles.heroGrowth}>
            <MaterialCommunityIcons name="trending-up" size={14} color={colors.onPrimaryContainer} />
            <Text style={styles.heroGrowthText}>{activeMembers} active</Text>
          </View>
        </View>
        <Text style={styles.heroFootnote}>Member records in your database</Text>
      </Panel>

      <View style={styles.statGrid}>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>ACTIVE</Text>
            <MaterialCommunityIcons name="account-group-outline" size={18} color={colors.primary} />
          </View>
          <Text style={styles.statValue}>{activeMembers}</Text>
          <View style={styles.statFoot}>
            <Text style={styles.statTrendMuted}>members</Text>
          </View>
        </Panel>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>CHECK-INS</Text>
            <MaterialCommunityIcons name="qrcode-scan" size={18} color={colors.secondary} />
          </View>
          <Text style={styles.statValue}>{todayCheckIns}</Text>
          <View style={styles.statFoot}>
            <Text style={styles.statTrendMuted}>today</Text>
          </View>
        </Panel>
        <Panel style={styles.statCard}>
          <View style={styles.statTop}>
            <Text style={styles.statLabel}>DUE SOON</Text>
            <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.tertiary} />
          </View>
          <Text style={styles.statValue}>{dueSoon}</Text>
          <View style={styles.statFoot}>
            <Text style={styles.statTrendMuted}>next 7 days</Text>
          </View>
        </Panel>
      </View>

      <View style={commonStyles.section}>
        <SectionHeading title="Club activity" action="This week" />
        <Panel style={styles.chartPanel}>
          <View style={styles.chartSummary}>
            <View>
              <Text style={styles.chartValue}>{weekTotal}</Text>
              <Text style={styles.chartCaption}>check-ins this week</Text>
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
          {!recentMembers.length ? <Text style={styles.emptyText}>Add your first member to get started.</Text> : null}
          {recentMembers.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              trailing={<StatusBadge status={member.status} />}
            />
          ))}
        </Panel>
      </View>

      <TouchableRipple style={styles.quickAction} onPress={() => router.push("/(tabs)/checkin")}>
        <View style={styles.quickActionContent}>
          <View style={styles.quickIcon}><MaterialCommunityIcons name="qrcode-scan" size={20} color={colors.primary} /></View>
        <View style={styles.quickCopy}>
          <Text style={styles.quickTitle}>Check in a member</Text>
          <Text style={styles.quickSubtitle}>Search or scan their membership pass</Text>
        </View>
          <MaterialCommunityIcons name="arrow-right" size={18} color={colors.onPrimary} />
        </View>
      </TouchableRipple>
    </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  profileButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  heroCard: { backgroundColor: palette.primaryContainer, borderColor: palette.primaryContainer, padding: 24, gap: 15, borderRadius: 28 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroLabelWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.primary },
  heroLabel: { color: palette.onPrimaryContainer, fontSize: 10, fontWeight: "700", letterSpacing: 0.7 },
  heroMetric: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  heroValue: { color: palette.onPrimaryContainer, fontSize: 52, lineHeight: 56, fontWeight: "700", letterSpacing: -2.5 },
  heroGrowth: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: palette.surfaceContainerLow },
  heroGrowthText: { color: palette.text, fontSize: 10, fontWeight: "600" },
  heroFootnote: { color: palette.onPrimaryContainer, fontSize: 11, fontWeight: "500" },
  statGrid: { flexDirection: "row", gap: 10 },
  statCard: { flex: 1, minHeight: 116, padding: 14, justifyContent: "space-between", borderRadius: 22 },
  statTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 4 },
  statLabel: { color: palette.muted, fontSize: 9, fontWeight: "600", letterSpacing: 0.5 },
  statValue: { color: palette.text, fontSize: 23, fontWeight: "700", letterSpacing: -0.8 },
  statFoot: { flexDirection: "row", alignItems: "center", gap: 5 },
  statTrend: { color: palette.primary, fontSize: 9, fontWeight: "500" },
  statTrendMuted: { color: palette.muted, fontSize: 9 },
  chartPanel: { paddingBottom: 16, borderRadius: 24 },
  chartSummary: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  chartValue: { color: palette.text, fontSize: 25, fontWeight: "700", letterSpacing: -0.7 },
  chartCaption: { color: palette.muted, fontSize: 12, marginTop: 2 },
  chart: { height: 132, flexDirection: "row", gap: 10, marginTop: 22 },
  chartColumn: { flex: 1, alignItems: "center", gap: 8 },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end", backgroundColor: palette.surfaceContainerHigh, borderRadius: 7, overflow: "hidden" },
  bar: { width: "100%", borderRadius: 7, backgroundColor: palette.secondary },
  barActive: { backgroundColor: palette.primary },
  chartDay: { color: palette.muted, fontSize: 10, fontWeight: "500" },
  chartDayActive: { color: palette.primary },
  memberPanel: { paddingHorizontal: 16, paddingVertical: 3 },
  quickAction: { borderRadius: radius.medium, backgroundColor: palette.primary },
  quickActionContent: { flexDirection: "row", alignItems: "center", gap: 13, padding: 16, paddingRight: 20 },
  quickIcon: { width: 44, height: 44, borderRadius: 16, backgroundColor: palette.onPrimary, alignItems: "center", justifyContent: "center" },
  quickCopy: { flex: 1, gap: 4 },
  quickTitle: { color: palette.onPrimary, fontSize: 14, fontWeight: "600" },
  quickSubtitle: { color: palette.onPrimary, fontSize: 11, opacity: 0.86 },
  errorCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14, backgroundColor: palette.errorContainer, borderColor: palette.error },
  errorText: { color: palette.onErrorContainer, fontSize: 12, lineHeight: 18, flex: 1 },
  emptyText: { color: palette.muted, fontSize: 12, paddingVertical: 14 },
  loadingCard: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 13, paddingHorizontal: 16 },
  loadingText: { color: palette.muted, fontSize: 12 },
});
