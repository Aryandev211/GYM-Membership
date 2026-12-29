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
  const { isDesktop, isMobile, isWide } = useResponsiveLayout();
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
            <View style={[styles.dataPanel, styles.kpiGridDesktop]}>
              <View style={[styles.kpiCellDesktop, styles.kpiCellDesktopDivider]}>
                <MetricCard
                  label="Total members"
                  value={members.length}
                  hint="In your directory"
                  plain
                  style={styles.kpiItemDesktop}
                />
              </View>
              <View style={[styles.kpiCellDesktop, styles.kpiCellDesktopDivider]}>
                <MetricCard
                  label="Active"
                  value={activeMembers}
                  hint={members.length ? `${Math.round((activeMembers / members.length) * 100)}% of total` : "No members yet"}
                  plain
                  style={styles.kpiItemDesktop}
                />
              </View>
              <View style={[styles.kpiCellDesktop, styles.kpiCellDesktopDivider]}>
                <MetricCard
                  label="Check-ins today"
                  value={todayCheckIns}
                  hint={`${weekTotal} this week`}
                  plain
                  style={styles.kpiItemDesktop}
                />
              </View>
              <View style={styles.kpiCellDesktop}>
                <MetricCard
                  label="Due soon"
                  value={dueSoon}
                  hint="Expiring in 7 days"
                  plain
                  style={styles.kpiItemDesktop}
                />
              </View>
            </View>
          ) : (
            <View style={[styles.dataPanel, styles.kpiGrid]}>
              <View style={[styles.kpiRowMobile, styles.kpiRowDivider]}>
                <View style={[styles.kpiCellMobile, styles.kpiCellMobileDivider]}>
                  <MetricCard
                    label="Total members"
                    value={members.length}
                    hint="In your directory"
                    plain
                    style={styles.kpiItemMobile}
                  />
                </View>
                <View style={styles.kpiCellMobile}>
                  <MetricCard
                    label="Active"
                    value={activeMembers}
                    hint={members.length ? `${Math.round((activeMembers / members.length) * 100)}% of total` : "No members yet"}
                    plain
                    style={styles.kpiItemMobile}
                  />
                </View>
              </View>
              <View style={styles.kpiRowMobile}>
                <View style={[styles.kpiCellMobile, styles.kpiCellMobileDivider]}>
                  <MetricCard
                    label="Check-ins today"
                    value={todayCheckIns}
                    hint={`${weekTotal} this week`}
                    plain
                    style={styles.kpiItemMobile}
                  />
                </View>
                <View style={styles.kpiCellMobile}>
                  <MetricCard
                    label="Due soon"
                    value={dueSoon}
                    hint="Expiring in 7 days"
                    plain
                    style={styles.kpiItemMobile}
                  />
                </View>
              </View>
            </View>
          )}
        </MotionFadeSlide>

        {/* Main Content Grid */}
        <MotionFadeSlide delay={100} duration={motionDuration.medium3} offset={12}>
          <View style={[styles.mainGrid, isDesktop && styles.mainGridDesktop]}>
            {/* Weekly Activity Chart */}
            <View style={[styles.dataPanel, styles.chartPanel, isDesktop && styles.chartColDesktop]}>
              <View style={[styles.chartHeader, isMobile && styles.chartHeaderMobile]}>
                <View>
                  <Text variant="titleMedium" style={styles.cardTitle}>
                    Weekly check-ins
                  </Text>
                  <Text variant="bodySmall" style={styles.cardSubtitle}>
                    Last 7 days of recorded attendance
                  </Text>
                </View>
                <Text variant="labelMedium" style={styles.totalText}>
                  {weekTotal} total
                </Text>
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
                            : withAlpha(colors.onSurface, mode === "dark" ? 0.3 : 0.18)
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
            </View>

            {/* Quick Actions */}
            <View style={[styles.dataPanel, styles.actionsPanel, isDesktop && styles.actionsColDesktop]}>
              <Text variant="titleMedium" style={styles.cardTitle}>
                Quick actions
              </Text>
              <Text variant="bodySmall" style={styles.cardSubtitle}>
                Common club workflows
              </Text>

              <LiquidGlassContainer spacing={0} style={styles.actionList}>
                <MotionSpringPress
                  onPress={() => router.push("/(tabs)/checkin")}
                  scaleTo={0.97}
                  hoverScale={1.005}
                >
                  <View style={[styles.quickItem, styles.quickItemDivider]}>
                    <View style={styles.quickItemContent}>
                      <View style={styles.quickIcon}>
                        <MaterialCommunityIcons name="qrcode-scan" size={18} color={colors.onSurfaceVariant} />
                      </View>
                      <View style={styles.quickCopy}>
                        <Text variant="titleSmall" style={styles.quickTitle}>
                          Check in a member
                        </Text>
                        <Text variant="bodySmall" style={styles.quickSub}>
                          Log daily attendance
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color={colors.onSurfaceVariant}
                      />
                    </View>
                  </View>
                </MotionSpringPress>

                <MotionSpringPress
                  onPress={() => router.push("/(tabs)/members")}
                  scaleTo={0.97}
                  hoverScale={1.005}
                >
                  <View style={[styles.quickItem, styles.quickItemDivider]}>
                    <View style={styles.quickItemContent}>
                      <View style={styles.quickIcon}>
                        <MaterialCommunityIcons name="account-plus-outline" size={18} color={colors.onSurfaceVariant} />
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
                  </View>
                </MotionSpringPress>

                <MotionSpringPress
                  onPress={() => router.push("/(tabs)/plans")}
                  scaleTo={0.97}
                  hoverScale={1.005}
                >
                  <View style={styles.quickItem}>
                    <View style={styles.quickItemContent}>
                      <View style={styles.quickIcon}>
                        <MaterialCommunityIcons name="layers-outline" size={18} color={colors.onSurfaceVariant} />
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
                  </View>
                </MotionSpringPress>
              </LiquidGlassContainer>
            </View>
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
            <View style={[styles.dataPanel, styles.memberPanel]}>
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
            </View>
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
      overflow: "hidden",
    },
    kpiGridDesktop: {
      flexDirection: "row",
    },
    kpiCellDesktop: {
      flex: 1,
      minWidth: 0,
      padding: 16,
    },
    kpiCellDesktopDivider: {
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: withAlpha(palette.onSurface, mode === "dark" ? 0.16 : 0.1),
    },
    kpiRowMobile: {
      flexDirection: "row",
      alignItems: "stretch",
    },
    kpiRowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: withAlpha(palette.onSurface, mode === "dark" ? 0.16 : 0.1),
    },
    kpiCellMobile: {
      flex: 1,
      minWidth: 0,
      padding: 16,
    },
    kpiCellMobileDivider: {
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: withAlpha(palette.onSurface, mode === "dark" ? 0.16 : 0.1),
    },
    kpiItemMobile: {
      flex: 1,
      minWidth: 0,
      padding: 0,
      gap: 4,
    },
    kpiItemDesktop: {
      flex: 1,
      minWidth: 0,
      padding: 0,
      gap: 4,
    },
    mainGrid: {
      gap: 16,
    },
    mainGridDesktop: {
      flexDirection: "row",
      alignItems: "stretch",
    },
    chartPanel: {
      padding: 16,
      gap: 16,
    },
    dataPanel: {
      backgroundColor: mode === "dark" ? palette.surfaceContainerHigh : palette.surfaceContainerLowest,
      borderRadius: radius.medium,
      borderColor: withAlpha(palette.onSurface, mode === "dark" ? 0.1 : 0.08),
      borderWidth: StyleSheet.hairlineWidth,
      overflow: "hidden",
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
    chartHeaderMobile: {
      flexDirection: "column",
      gap: 4,
    },
    cardTitle: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    cardSubtitle: {
      color: palette.onSurfaceVariant,
      marginTop: 2,
    },
    totalText: {
      color: palette.onSurfaceVariant,
      fontVariant: ["tabular-nums"],
    },
    chart: {
      height: 168,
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
    },
    bar: {
      width: "44%",
      alignSelf: "center",
      borderTopLeftRadius: radius.xs,
      borderTopRightRadius: radius.xs,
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
      padding: 16,
      gap: 4,
    },
    actionsColDesktop: {
      flex: 1,
    },
    actionList: {
      gap: 0,
      marginTop: 12,
    },
    quickItem: {
      width: "100%",
    },
    quickItemDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: withAlpha(palette.onSurface, mode === "dark" ? 0.1 : 0.08),
    },
    quickItemContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 12,
    },
    quickIcon: {
      width: 36,
      height: 36,
      borderRadius: radius.small,
      backgroundColor: palette.surfaceContainer,
      alignItems: "center",
      justifyContent: "center",
    },
    quickCopy: {
      flex: 1,
      gap: 1,
    },
    quickTitle: {
      color: palette.onSurface,
      fontWeight: "500",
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
