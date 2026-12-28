import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ActivityIndicator,
  Divider,
  Menu,
  Text,
} from "react-native-paper";
import { useAuth } from "../../src/auth";
import {
  CheckIn,
  getCheckInsSince,
  getMembers,
  invalidateBackendCache,
} from "../../src/backend";
import {
  EmptyState,
  MemberRow,
  MetricCard,
  PageHeader,
  Panel,
  SectionHeading,
  StatusBadge,
  useResponsiveLayout,
} from "../../src/components";
import { Member } from "../../src/data";
import {
  LiquidGlassButton,
  LiquidGlassContainer,
  LiquidGlassIconButton,
  LiquidGlassSurface,
} from "../../src/liquid-glass";
import { MotionBar, MotionFadeSlide, motionDuration, MotionSpringPress } from "../../src/motion";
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

export default function OverviewScreen() {
  const router = useRouter();
  const { colors, mode, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isDesktop, isWide } = useResponsiveLayout();
  const { session, signOut } = useAuth();

  const [members, setMembers] = useState<Member[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const hasLoadedRef = useRef(false);

  const recentMembers = members.slice(0, 4);
  const todayCheckIns = checkIns.filter(
    (item) => new Date(item.checked_in_at).toDateString() === new Date().toDateString(),
  ).length;
  const dueSoon = members.filter((member) => member.status === "Due soon").length;
  const activeMembers = members.filter((member) => member.status === "Active").length;

  const week = useMemo(() => {
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(today.getDate() - (6 - index));
      const count = checkIns.filter(
        (item) => new Date(item.checked_in_at).toDateString() === date.toDateString(),
      ).length;
      return {
        key: date.toISOString().slice(0, 10),
        day: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date).slice(0, 3),
        count,
        active: index === 6,
      };
    });
    const maxCount = Math.max(1, ...days.map((day) => day.count));
    return days.map((day) => ({
      ...day,
      height: day.count ? Math.max(14, Math.round((day.count / maxCount) * 100)) : 6,
    }));
  }, [checkIns]);
  const weekTotal = week.reduce((total, item) => total + item.count, 0);

  const refresh = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true);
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
      hasLoadedRef.current = true;
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your club data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const handleSignOut = () => {
    setMenuVisible(false);
    const runSignOut = () => {
      void signOut()
        .then(() => router.replace("/login"))
        .catch((signOutError: unknown) => {
          const message = signOutError instanceof Error ? signOutError.message : "Please try again.";
          if (Platform.OS === "web") {
            window.alert(`Sign out failed: ${message}`);
          } else {
            Alert.alert("Sign out failed", message);
          }
        });
    };

    if (Platform.OS === "web") {
      if (window.confirm("Sign out of your gym admin account?")) runSignOut();
      return;
    }

    Alert.alert("Sign out", "Sign out of your gym admin account?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: runSignOut },
    ]);
  };

  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[commonStyles.page, isWide && commonStyles.pageWide]}
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          eyebrow={todayLabel}
          title="Overview"
          subtitle="Membership health and daily check-in activity."
          action={
            <LiquidGlassContainer spacing={8} style={styles.headerActions}>
              <LiquidGlassIconButton
                icon="refresh"
                size={40}
                iconSize={20}
                color={colors.onSurface}
                accessibilityLabel="Refresh overview"
                onPress={() => {
                  invalidateBackendCache();
                  void refresh();
                }}
              />
              <Menu
                visible={menuVisible}
                onDismiss={() => setMenuVisible(false)}
                anchor={
                  <LiquidGlassIconButton
                    icon="account-circle-outline"
                    size={40}
                    iconSize={22}
                    color={colors.primary}
                    accessibilityLabel="Account menu"
                    onPress={() => setMenuVisible(true)}
                  />
                }
                contentStyle={styles.menuContent}
              >
                <Menu.Item
                  title={session?.user.email ?? "Admin account"}
                  leadingIcon="shield-account-outline"
                  disabled
                />
                <Divider />
                <Menu.Item
                  title={mode === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                  leadingIcon={mode === "dark" ? "white-balance-sunny" : "weather-night"}
                  onPress={() => {
                    setMenuVisible(false);
                    toggleTheme();
                  }}
                />
                <Menu.Item
                  title="Sign out"
                  leadingIcon="logout"
                  onPress={handleSignOut}
                />
              </Menu>
            </LiquidGlassContainer>
          }
        />

        {error ? (
          <LiquidGlassSurface
            effect="clear"
            borderRadius={radius.control}
            tintColor={withAlpha(colors.error, mode === "dark" ? 0.22 : 0.12)}
            style={[styles.errorBanner, { borderColor: withAlpha(colors.error, 0.35) }]}
          >
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={20}
              color={colors.error}
            />
            <Text variant="bodyMedium" style={styles.errorText}>
              {error}
            </Text>
            <LiquidGlassButton variant="ghost" size="small" onPress={() => void refresh()}>
              Retry
            </LiquidGlassButton>
          </LiquidGlassSurface>
        ) : null}

        {loading ? (
          <LiquidGlassSurface
            effect="clear"
            borderRadius={radius.pill}
            style={styles.syncChip}
          >
            <ActivityIndicator color={colors.primary} size={14} />
            <Text variant="labelMedium" style={styles.syncText}>
              Syncing club data...
            </Text>
          </LiquidGlassSurface>
        ) : null}

        {/* KPI Metric Grid */}
        <MotionFadeSlide delay={40} duration={motionDuration.medium2} offset={10}>
          {isDesktop ? (
            <LiquidGlassContainer spacing={16} style={[styles.kpiGrid, styles.kpiGridDesktop]}>
              <MetricCard
                label="Total members"
                value={members.length}
                hint="In your directory"
                icon="account-group-outline"
                tone="primary"
                style={styles.kpiItemDesktop}
              />
              <MetricCard
                label="Active"
                value={activeMembers}
                hint={members.length ? `${Math.round((activeMembers / members.length) * 100)}% of total` : "No members yet"}
                icon="check-circle-outline"
                tone="success"
                style={styles.kpiItemDesktop}
              />
              <MetricCard
                label="Check-ins today"
                value={todayCheckIns}
                hint={`${weekTotal} this week`}
                icon="qrcode-scan"
                tone="tertiary"
                style={styles.kpiItemDesktop}
              />
              <MetricCard
                label="Due soon"
                value={dueSoon}
                hint="Expiring in 7 days"
                icon="calendar-clock-outline"
                tone="warning"
                style={styles.kpiItemDesktop}
              />
            </LiquidGlassContainer>
          ) : (
            <View style={styles.kpiGrid}>
              <View style={styles.kpiRowMobile}>
                <MetricCard
                  label="Total members"
                  value={members.length}
                  hint="In your directory"
                  icon="account-group-outline"
                  tone="primary"
                  style={styles.kpiItemMobile}
                />
                <MetricCard
                  label="Active"
                  value={activeMembers}
                  hint={members.length ? `${Math.round((activeMembers / members.length) * 100)}% of total` : "No members yet"}
                  icon="check-circle-outline"
                  tone="success"
                  style={styles.kpiItemMobile}
                />
              </View>
              <View style={styles.kpiRowMobile}>
                <MetricCard
                  label="Check-ins today"
                  value={todayCheckIns}
                  hint={`${weekTotal} this week`}
                  icon="qrcode-scan"
                  tone="tertiary"
                  style={styles.kpiItemMobile}
                />
                <MetricCard
                  label="Due soon"
                  value={dueSoon}
                  hint="Expiring in 7 days"
                  icon="calendar-clock-outline"
                  tone="warning"
                  style={styles.kpiItemMobile}
                />
              </View>
            </View>
          )}
        </MotionFadeSlide>

        {/* Main Content Grid */}
        <MotionFadeSlide delay={100} duration={motionDuration.medium3} offset={12}>
          <View style={[styles.mainGrid, isDesktop && styles.mainGridDesktop]}>
            {/* Weekly Activity Chart */}
            <Panel style={[styles.chartPanel, isDesktop && styles.chartColDesktop]}>
              <View style={styles.chartHeader}>
                <View>
                  <Text variant="titleMedium" style={styles.cardTitle}>
                    Weekly check-ins
                  </Text>
                  <Text variant="bodySmall" style={styles.cardSubtitle}>
                    Last 7 days of recorded attendance
                  </Text>
                </View>
                <LiquidGlassSurface
                  effect="clear"
                  borderRadius={radius.pill}
                  tintColor={withAlpha(colors.primary, mode === "dark" ? 0.22 : 0.12)}
                  style={[styles.totalPill, { borderColor: withAlpha(colors.primary, 0.25) }]}
                >
                  <Text variant="labelMedium" style={styles.totalPillText}>
                    {weekTotal} total
                  </Text>
                </LiquidGlassSurface>
              </View>

              <View style={styles.chart}>
                {week.map((item, idx) => (
                  <View key={item.key} style={styles.chartColumn}>
                    <Text
                      variant="labelSmall"
                      style={[styles.barValue, item.active && styles.barValueActive]}
                    >
                      {item.count}
                    </Text>
                    <View style={styles.barTrack}>
                      <MotionBar
                        targetPercent={item.height}
                        color={
                          item.active
                            ? colors.primary
                            : withAlpha(colors.primary, mode === "dark" ? 0.34 : 0.22)
                        }
                        delay={140 + idx * 35}
                        style={styles.bar}
                      />
                    </View>
                    <Text
                      variant="labelSmall"
                      style={[styles.chartDay, item.active && styles.chartDayActive]}
                    >
                      {item.day}
                    </Text>
                  </View>
                ))}
              </View>
            </Panel>

            {/* Quick Actions */}
            <Panel style={[styles.actionsPanel, isDesktop && styles.actionsColDesktop]}>
              <Text variant="titleMedium" style={styles.cardTitle}>
                Quick actions
              </Text>
              <Text variant="bodySmall" style={styles.cardSubtitle}>
                Common club workflows
              </Text>

              <LiquidGlassContainer spacing={10} style={styles.actionList}>
                <MotionSpringPress
                  onPress={() => router.push("/(tabs)/checkin")}
                  scaleTo={0.97}
                  hoverScale={1.015}
                  shimmerColor="rgba(255,255,255,0.4)"
                  shimmerRadius={radius.medium}
                >
                  <LiquidGlassSurface
                    effect="regular"
                    interactive
                    borderRadius={radius.medium}
                    tintColor={withAlpha(colors.primary, mode === "dark" ? 0.2 : 0.1)}
                    elevationLevel={1}
                    style={[
                      styles.quickItem,
                      { borderColor: withAlpha(colors.primary, mode === "dark" ? 0.38 : 0.24) },
                    ]}
                  >
                    <View style={styles.quickItemContent}>
                      <View style={styles.quickIconPrimary}>
                        <MaterialCommunityIcons name="qrcode-scan" size={20} color={colors.onPrimary} />
                      </View>
                      <View style={styles.quickCopy}>
                        <Text variant="titleSmall" style={styles.quickTitlePrimary}>
                          Check in a member
                        </Text>
                        <Text variant="bodySmall" style={styles.quickSubPrimary}>
                          Log daily attendance
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                  </LiquidGlassSurface>
                </MotionSpringPress>

                <MotionSpringPress
                  onPress={() => router.push("/(tabs)/members")}
                  scaleTo={0.97}
                  hoverScale={1.015}
                  shimmerColor={colors.glassShimmer}
                  shimmerRadius={radius.medium}
                >
                  <LiquidGlassSurface
                    effect="clear"
                    interactive
                    borderRadius={radius.medium}
                    elevationLevel={1}
                    style={styles.quickItem}
                  >
                    <View style={styles.quickItemContent}>
                      <View style={styles.quickIcon}>
                        <MaterialCommunityIcons name="account-plus-outline" size={20} color={colors.primary} />
                      </View>
                      <View style={styles.quickCopy}>
                        <Text variant="titleSmall" style={styles.quickTitle}>
                          Manage members
                        </Text>
                        <Text variant="bodySmall" style={styles.quickSub}>
                          Search or add a member
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color={colors.onSurfaceVariant}
                      />
                    </View>
                  </LiquidGlassSurface>
                </MotionSpringPress>

                <MotionSpringPress
                  onPress={() => router.push("/(tabs)/plans")}
                  scaleTo={0.97}
                  hoverScale={1.015}
                  shimmerColor={colors.glassShimmer}
                  shimmerRadius={radius.medium}
                >
                  <LiquidGlassSurface
                    effect="clear"
                    interactive
                    borderRadius={radius.medium}
                    elevationLevel={1}
                    style={styles.quickItem}
                  >
                    <View style={styles.quickItemContent}>
                      <View style={styles.quickIcon}>
                        <MaterialCommunityIcons name="layers-outline" size={20} color={colors.primary} />
                      </View>
                      <View style={styles.quickCopy}>
                        <Text variant="titleSmall" style={styles.quickTitle}>
                          Review plans
                        </Text>
                        <Text variant="bodySmall" style={styles.quickSub}>
                          Tiers and enrollment counts
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color={colors.onSurfaceVariant}
                      />
                    </View>
                  </LiquidGlassSurface>
                </MotionSpringPress>
              </LiquidGlassContainer>
            </Panel>
          </View>
        </MotionFadeSlide>

        {/* Recent Members */}
        <MotionFadeSlide delay={160} duration={motionDuration.medium3} offset={12}>
          <View style={commonStyles.section}>
            <SectionHeading
              title="Recent members"
              action="View all"
              onAction={() => router.push("/(tabs)/members")}
            />
            <Panel style={styles.memberPanel}>
              {!recentMembers.length ? (
                <EmptyState
                  icon="account-group-outline"
                  title="No members yet"
                  description="Add your first member to start tracking memberships and daily check-ins."
                  actionLabel="Go to members"
                  onAction={() => router.push("/(tabs)/members")}
                />
              ) : (
                recentMembers.map((member, index) => (
                  <MemberRow
                    key={member.id}
                    member={member}
                    noBorder={index === recentMembers.length - 1}
                    trailing={<StatusBadge status={member.status} />}
                    onPress={() => router.push("/(tabs)/members")}
                  />
                ))
              )}
            </Panel>
          </View>
        </MotionFadeSlide>

        <View style={styles.footer}>
          <MaterialCommunityIcons
            name="database-check-outline"
            size={15}
            color={colors.onSurfaceVariant}
          />
          <Text variant="bodySmall" style={styles.footerText}>
            Live data from your Supabase club database
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette, mode: ThemeMode) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "transparent",
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    menuContent: {
      backgroundColor: palette.surfaceContainerLowest,
      borderRadius: radius.medium,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.outlineVariant,
      ...glassElevation(mode, 3),
      ...webBackdropBlur(22),
    },
    errorBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    errorText: {
      flex: 1,
      color: palette.error,
    },
    syncChip: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 7,
    },
    syncText: {
      color: palette.onSurfaceVariant,
    },
    kpiGrid: {
      gap: 12,
    },
    kpiGridDesktop: {
      flexDirection: "row",
      flexWrap: "nowrap",
      gap: 16,
    },
    kpiRowMobile: {
      flexDirection: "row",
      alignItems: "stretch",
      gap: 12,
    },
    kpiItemMobile: {
      flex: 1,
      minWidth: 0,
    },
    kpiItemDesktop: {
      flex: 1,
      minWidth: 0,
    },
    mainGrid: {
      gap: 16,
    },
    mainGridDesktop: {
      flexDirection: "row",
      alignItems: "stretch",
    },
    chartPanel: {
      padding: 20,
      gap: 20,
    },
    chartColDesktop: {
      flex: 1.5,
    },
    chartHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
    },
    cardTitle: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    cardSubtitle: {
      color: palette.onSurfaceVariant,
      marginTop: 2,
    },
    totalPill: {
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    totalPillText: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    chart: {
      height: 180,
      flexDirection: "row",
      gap: 10,
      alignItems: "flex-end",
    },
    chartColumn: {
      flex: 1,
      alignItems: "center",
      gap: 6,
      height: "100%",
    },
    barValue: {
      color: palette.onSurfaceVariant,
      fontVariant: ["tabular-nums"],
    },
    barValueActive: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    barTrack: {
      flex: 1,
      width: "100%",
      maxWidth: 44,
      justifyContent: "flex-end",
      backgroundColor: withAlpha(palette.onSurface, mode === "dark" ? 0.08 : 0.05),
      borderRadius: radius.small,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.glassBorderBottom,
      overflow: "hidden",
    },
    bar: {
      width: "100%",
      borderRadius: radius.small,
    },
    chartDay: {
      color: palette.onSurfaceVariant,
    },
    chartDayActive: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontWeight: "600",
    },
    actionsPanel: {
      padding: 20,
      gap: 4,
    },
    actionsColDesktop: {
      flex: 1,
    },
    actionList: {
      gap: 10,
      marginTop: 14,
    },
    quickItem: {
      width: "100%",
    },
    quickItemContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
    },
    quickIconPrimary: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: palette.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    quickIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: withAlpha(palette.primary, mode === "dark" ? 0.18 : 0.1),
      alignItems: "center",
      justifyContent: "center",
    },
    quickCopy: {
      flex: 1,
      gap: 1,
    },
    quickTitlePrimary: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    quickSubPrimary: {
      color: palette.onSurfaceVariant,
    },
    quickTitle: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    quickSub: {
      color: palette.onSurfaceVariant,
    },
    memberPanel: {
      paddingHorizontal: 18,
      paddingVertical: 4,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 4,
    },
    footerText: {
      color: palette.onSurfaceVariant,
    },
  });
