import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect } from "expo-router";
import NetInfo from "@react-native-community/netinfo";
import { randomUUID } from "expo-crypto";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ProgressBar,
  Snackbar,
  Text,
} from "react-native-paper";
import {
  createCheckIn,
  getCheckInsSince,
  getMembers,
  redeemMemberCheckInCode,
} from "../../src/backend";
import { useAuth } from "../../src/auth";
import {
  Avatar,
  EmptyState,
  MemberRow,
  PageHeader,
  Panel,
  SearchField,
  SectionHeading,
  StatusBadge,
  useResponsiveLayout,
} from "../../src/components";
import { Member } from "../../src/data";
import { readStaffMemberCache, saveStaffMemberCache } from "../../src/offline-checkins";
import {
  appendQueuedCheckIn,
  getQueuedCheckIns,
  newQueuedCheckIn,
  QueuedCheckIn,
  updateQueuedCheckIns,
} from "../../src/offline-checkins";
import { LiquidGlassButton, LiquidGlassSurface } from "../../src/liquid-glass";
import { MotionFadeSlide, motionDuration } from "../../src/motion";
import { CheckInSkeleton, SkeletonBlock } from "../../src/skeleton";
import { hapticSuccess } from "../../src/haptics";
import { createCommonStyles, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";
import { getMembershipStatus } from "../../src/member-stats";

const MEMBER_PAGE_SIZE = 15;

export default function CheckInScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isDesktop, isWide } = useResponsiveLayout();
  const { session } = useAuth();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [query, setQuery] = useState("");
  const [visibleMemberCount, setVisibleMemberCount] = useState(MEMBER_PAGE_SIZE);
  const [visibleCheckedInCount, setVisibleCheckedInCount] = useState(MEMBER_PAGE_SIZE);
  const [members, setMembers] = useState<Member[]>([]);
  const [checkedIn, setCheckedIn] = useState<string[]>([]);
  const [checkInCount, setCheckInCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [networkAvailable, setNetworkAvailable] = useState<boolean | null>(null);
  const [usingOfflineRoster, setUsingOfflineRoster] = useState(false);
  const [rosterUpdatedAt, setRosterUpdatedAt] = useState<string | null>(null);
  const [queuedCheckIns, setQueuedCheckIns] = useState<QueuedCheckIn[]>([]);
  const [syncingQueuedCheckIns, setSyncingQueuedCheckIns] = useState(false);
  const scanLockRef = useRef(false);
  const syncLockRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true);
    setError(null);
    try {
      const connection = await NetInfo.fetch();
      if (connection.isConnected === false || connection.isInternetReachable === false) {
        throw new Error("No internet connection.");
      }
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const [nextMembers, todayCheckIns] = await Promise.all([
        getMembers(),
        getCheckInsSince(startOfToday),
      ]);
      setMembers(nextMembers);
      setCheckInCount(todayCheckIns.length);
      setCheckedIn([...new Set(todayCheckIns.map((checkIn) => checkIn.member_id))]);
      setUsingOfflineRoster(false);
      if (session?.user.id) {
        try {
          const savedAt = await saveStaffMemberCache(
            session.user.id,
            nextMembers
              .filter((member) => member.status !== "Expired")
              .map(({ id, name, membershipExpiresAt }) => ({ id, name, membershipExpiresAt })),
          );
          setRosterUpdatedAt(savedAt);
        } catch (cacheError) {
          setError(
            cacheError instanceof Error
              ? `Roster loaded, but offline cache could not be saved: ${cacheError.message}`
              : "Roster loaded, but offline cache could not be saved.",
          );
        }
      }
      hasLoadedRef.current = true;
    } catch (loadError) {
      let cached: Awaited<ReturnType<typeof readStaffMemberCache>> = null;
      try {
        cached = session?.user.id ? await readStaffMemberCache(session.user.id) : null;
      } catch (cacheError) {
        setError(
          cacheError instanceof Error
            ? `Could not read the offline roster: ${cacheError.message}`
            : "Could not read the offline roster.",
        );
        return;
      }
      if (cached) {
        const cachedMembers: Member[] = cached.value
          .map((member) => ({
            ...member,
            email: "",
            planId: "",
            plan: "Cached roster",
            status: getMembershipStatus(member.membershipExpiresAt),
            nextBilling: new Date(`${member.membershipExpiresAt}T00:00:00`).toLocaleDateString(),
            lastVisit: "Unavailable offline",
            initials: member.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase(),
            color: "#7557d9",
          }))
          .filter((member) => member.status !== "Expired");
        setMembers(cachedMembers);
        setCheckInCount(0);
        setCheckedIn([]);
        setUsingOfflineRoster(true);
        setRosterUpdatedAt(cached.savedAt);
        setError(null);
        hasLoadedRef.current = true;
      } else {
        setError(
          loadError instanceof Error
            ? `${loadError.message} No unexpired offline roster is available.`
            : "Could not load check-ins. No unexpired offline roster is available.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [session?.user.id]);

  const syncQueuedCheckIns = useCallback(async () => {
    if (!session?.user.id || syncLockRef.current) return;
    syncLockRef.current = true;
    setSyncingQueuedCheckIns(true);
    try {
      let syncedAny = false;
      let shouldStop = false;
      while (!shouldStop) {
        const queue = await getQueuedCheckIns();
        const pending = queue.filter((item) => item.status === "pending");
        if (!pending.length) break;

        for (const entry of pending) {
          try {
            await createCheckIn(entry.memberId, entry.id, entry.checkedInAt);
            await updateQueuedCheckIns((current) => current.filter((item) => item.id !== entry.id));
            syncedAny = true;
          } catch (syncError) {
            const hasServerErrorCode =
              syncError !== null &&
              typeof syncError === "object" &&
              "code" in syncError &&
              typeof syncError.code === "string";
            if (hasServerErrorCode) {
              await updateQueuedCheckIns((current) =>
                current.map((item) =>
                  item.id === entry.id
                      ? {
                          ...item,
                          status: "rejected",
                          error: syncError && typeof syncError === "object" && "message" in syncError && typeof syncError.message === "string"
                            ? syncError.message
                            : "Server rejected this check-in.",
                        }
                      : item,
                ),
              );
              continue;
            }
            shouldStop = true;
            break;
          }
        }
      }
      setQueuedCheckIns(await getQueuedCheckIns());
      if (syncedAny) await refresh();
    } catch (syncError) {
      setError(syncError instanceof Error ? syncError.message : "Could not sync offline check-ins.");
    } finally {
      syncLockRef.current = false;
      setSyncingQueuedCheckIns(false);
    }
  }, [refresh, session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      void getQueuedCheckIns().then(setQueuedCheckIns).catch((queueError: unknown) => {
        setError(queueError instanceof Error ? queueError.message : "Could not read offline check-ins.");
      });
      void syncQueuedCheckIns();
    }, [refresh, syncQueuedCheckIns]),
  );

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = state.isConnected === true && state.isInternetReachable !== false;
      setNetworkAvailable(online);
      if (online) void syncQueuedCheckIns();
    });
    return unsubscribe;
  }, [syncQueuedCheckIns]);

  const eligibleMembers = useMemo(
    () => members.filter((member) => member.status !== "Expired"),
    [members],
  );
  const checkedInSet = useMemo(() => new Set(checkedIn), [checkedIn]);

  const availableMembers = useMemo(
    () =>
      eligibleMembers.filter((member) =>
        `${member.name} ${member.plan}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [eligibleMembers, query],
  );
  const visibleAvailableMembers = availableMembers.slice(0, visibleMemberCount);

  const checkedInMembers = useMemo(
    () => members.filter((member) => checkedInSet.has(member.id)),
    [members, checkedInSet],
  );
  const visibleCheckedInMembers = checkedInMembers.slice(0, visibleCheckedInCount);

  const attendanceRatio = eligibleMembers.length
    ? Math.min(1, checkedIn.length / eligibleMembers.length)
    : 0;

  const handleCheckIn = async (member: Member) => {
    setSavingMemberId(member.id);
    setError(null);
    const checkedInAt = new Date().toISOString();
    const idempotencyKey = randomUUID();
    try {
      const state = await NetInfo.fetch();
      const isOffline = state.isConnected === false || state.isInternetReachable === false;
      if (isOffline) {
        const nextQueue = await updateQueuedCheckIns((queue) =>
          appendQueuedCheckIn(
            queue,
            newQueuedCheckIn(member.id, checkedInAt, idempotencyKey),
          ),
        );
        setQueuedCheckIns(nextQueue);
        setSnackbar(`${member.name} check-in saved. Pending sync.`);
        return;
      }

      try {
        await createCheckIn(member.id, idempotencyKey, checkedInAt);
      } catch (onlineError) {
        const currentNetwork = await NetInfo.fetch();
        if (currentNetwork.isConnected !== false && currentNetwork.isInternetReachable !== false) {
          throw onlineError;
        }
        const nextQueue = await updateQueuedCheckIns((queue) =>
          appendQueuedCheckIn(
            queue,
            newQueuedCheckIn(member.id, checkedInAt, idempotencyKey),
          ),
        );
        setQueuedCheckIns(nextQueue);
        setSnackbar(`${member.name} check-in saved. Pending sync.`);
        return;
      }
      const time = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date());
      setMembers((current) =>
        current.map((item) =>
          item.id === member.id ? { ...item, lastVisit: `Today, ${time}` } : item,
        ),
      );
      setCheckedIn((current) =>
        current.includes(member.id) ? current : [...current, member.id],
      );
      setCheckInCount((count) => count + 1);
      setSnackbar(`${member.name} checked in.`);
      hapticSuccess();
    } catch (checkInError) {
      setError(checkInError instanceof Error ? checkInError.message : "Could not check in this member.");
    } finally {
      setSavingMemberId(null);
    }
  };

  const retryRejectedCheckIn = async (entry: QueuedCheckIn) => {
    try {
      const nextQueue = await updateQueuedCheckIns((queue) =>
        queue.map((item) =>
          item.id === entry.id ? { ...item, status: "pending" as const, error: undefined } : item,
        ),
      );
      setQueuedCheckIns(nextQueue);
      await syncQueuedCheckIns();
    } catch (queueError) {
      setError(queueError instanceof Error ? queueError.message : "Could not retry this check-in.");
    }
  };

  const openScanner = async () => {
    try {
      if (!cameraPermission?.granted) {
        const permission = await requestCameraPermission();
        if (!permission.granted) {
          setError("Camera access is required to scan member passes.");
          return;
        }
      }
      setError(null);
      setScannerOpen(true);
    } catch (permissionError) {
      setError(
        permissionError instanceof Error
          ? permissionError.message
          : "Could not request camera access.",
      );
    }
  };

  const handleQrScan = async (code: string) => {
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    setScanning(true);
    setError(null);
    try {
      const result = await redeemMemberCheckInCode(code);
      const time = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(result.checkedInAt));
      setMembers((current) =>
        current.map((member) =>
          member.id === result.memberId
            ? { ...member, lastVisit: `Today, ${time}` }
            : member,
        ),
      );
      setCheckedIn((current) =>
        current.includes(result.memberId) ? current : [...current, result.memberId],
      );
      setCheckInCount((count) => count + 1);
      setSnackbar(`${result.memberName} checked in.`);
      hapticSuccess();
      setScannerOpen(false);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : "Could not check in this member.");
      setScannerOpen(false);
    } finally {
      scanLockRef.current = false;
      setScanning(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[commonStyles.page, isWide && commonStyles.pageWide]}
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          eyebrow="Attendance"
          title="Check-in"
          subtitle="Record daily member visits and view who is in today."
        />

        {usingOfflineRoster || networkAvailable === false ? (
          <Panel style={styles.offlineNotice}>
            <MaterialCommunityIcons name="wifi-off" size={20} color={colors.onPrimaryContainer} />
            <View style={styles.offlineCopy}>
              <Text variant="titleSmall" style={styles.offlineTitle}>Offline check-in mode</Text>
              <Text variant="bodySmall" style={styles.offlineText}>
                {usingOfflineRoster && rosterUpdatedAt
                  ? `Using the staff roster cached ${new Date(rosterUpdatedAt).toLocaleString()}. It expires after 24 hours.`
                  : "No valid cached roster is available. Connect to the internet before checking members in."}
                {" "}Offline check-ins stay pending until the server confirms them.
              </Text>
            </View>
          </Panel>
        ) : null}

        {usingOfflineRoster ? (
          <Panel style={styles.summaryCard}>
            <Text variant="titleSmall" style={styles.offlineTitle}>Daily totals unavailable</Text>
            <Text variant="bodySmall" style={styles.offlineText}>
              The cached roster is for identifying members only. Today&apos;s attendance totals refresh after reconnecting.
            </Text>
          </Panel>
        ) : (
          <MotionFadeSlide delay={40} duration={motionDuration.medium2} offset={10}>
            {loading ? (
              <Panel style={styles.summaryCard}>
                <SkeletonBlock width="42%" height={26} />
                <SkeletonBlock width="68%" height={14} />
                <SkeletonBlock width="100%" height={8} borderRadius={4} />
              </Panel>
            ) : (
              <Panel style={styles.summaryCard}>
                <View style={styles.summaryTop}>
                  <View style={styles.summaryLeft}>
                    <View style={styles.summaryIcon}>
                      <MaterialCommunityIcons
                        name="calendar-check-outline"
                        size={22}
                        color={colors.primary}
                      />
                    </View>
                    <View>
                      <Text variant="headlineMedium" style={styles.summaryNumber}>
                        {checkInCount}
                      </Text>
                      <Text variant="bodySmall" style={styles.summaryLabel}>
                        Check-ins recorded today
                      </Text>
                    </View>
                  </View>
                  <View style={styles.openPill}>
                    <View style={styles.openDot} />
                    <Text variant="labelSmall" style={styles.openText}>
                      Open
                    </Text>
                  </View>
                </View>

                <View style={styles.progressBlock}>
                  <View style={styles.progressHeader}>
                    <Text variant="labelMedium" style={styles.progressLabel}>
                      Eligible members checked in
                    </Text>
                    <Text variant="labelMedium" style={styles.progressValue}>
                      {checkedIn.length} / {eligibleMembers.length}
                    </Text>
                  </View>
                  <ProgressBar
                    progress={attendanceRatio}
                    color={colors.primary}
                    style={styles.progressBar}
                  />
                </View>
              </Panel>
            )}
          </MotionFadeSlide>
        )}

        {error ? (
          <LiquidGlassSurface
            effect="clear"
            borderRadius={radius.control}
            tintColor={withAlpha(colors.error, 0.22)}
            style={[styles.errorBanner, { borderColor: withAlpha(colors.error, 0.35) }]}
          >
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={18}
              color={colors.error}
            />
            <Text variant="bodySmall" style={styles.errorText}>
              {error}
            </Text>
          </LiquidGlassSurface>
        ) : null}

        {/* Responsive Main Layout */}
        {loading ? <CheckInSkeleton isDesktop={isDesktop} /> : (
        <MotionFadeSlide delay={100} duration={motionDuration.medium3} offset={12}>
          <View style={[styles.mainGrid, isDesktop && styles.mainGridDesktop]}>
            {/* Left Column: Manual Check-in */}
            <View style={[styles.leftCol, isDesktop && styles.leftColDesktop]}>
              <View style={commonStyles.section}>
                <SectionHeading title="Manual check-in" />
                <SearchField
                  value={query}
                  onChangeText={(value) => {
                    setQuery(value);
                    setVisibleMemberCount(MEMBER_PAGE_SIZE);
                  }}
                  placeholder="Search eligible members"
                />

                {!availableMembers.length ? (
                  <Panel style={styles.statePanel}>
                    <EmptyState
                      icon="account-search-outline"
                      title="No eligible members found"
                      description={
                        query.trim()
                          ? "No active or due-soon members match your search."
                          : "Add an active member to start recording check-ins."
                      }
                    />
                  </Panel>
                ) : (
                  <View style={styles.memberList}>
                    {visibleAvailableMembers.map((member) => {
                      const isCheckedIn = checkedInSet.has(member.id);
                      return (
                        <Panel key={member.id} style={styles.memberCard}>
                          <MemberRow
                            member={member}
                            noBorder
                            trailing={<StatusBadge status={member.status} />}
                          />
                          <View style={styles.checkinFooter}>
                            <Text variant="bodySmall" style={styles.planText}>
                              {member.plan} plan
                            </Text>
                            <LiquidGlassButton
                              variant={isCheckedIn ? "tinted" : "primary"}
                              size="small"
                              icon={isCheckedIn ? "check" : networkAvailable === false ? "content-save-outline" : "login"}
                              disabled={isCheckedIn || savingMemberId === member.id}
                              loading={savingMemberId === member.id}
                              onPress={() => void handleCheckIn(member)}
                            >
                              {isCheckedIn ? "Checked in" : networkAvailable === false ? "Queue check-in" : "Check in"}
                            </LiquidGlassButton>
                          </View>
                        </Panel>
                      );
                    })}
                    {visibleAvailableMembers.length < availableMembers.length ? (
                      <LiquidGlassButton
                        size="small"
                        variant="tinted"
                        onPress={() =>
                          setVisibleMemberCount((count) => count + MEMBER_PAGE_SIZE)
                        }
                      >
                        Show more members
                      </LiquidGlassButton>
                    ) : null}
                  </View>
                )}
              </View>
            </View>

            {/* Right Column: Checked in today + QR scanner */}
            <View style={[styles.rightCol, isDesktop && styles.rightColDesktop]}>
              <View style={commonStyles.section}>
                <SectionHeading
                  title="Checked in today"
                  action={`${checkedInMembers.length} total`}
                />
                <Panel style={styles.todayPanel}>
                  {!checkedInMembers.length ? (
                    <EmptyState
                      icon="clock-outline"
                      title="No visits yet today"
                      description="Members you check in will appear here."
                    />
                  ) : (
                    visibleCheckedInMembers.map((member, index) => (
                      <View
                        key={member.id}
                        style={[
                          styles.currentRow,
                          index === checkedInMembers.length - 1 && styles.currentRowLast,
                        ]}
                      >
                        <Avatar initials={member.initials} color={member.color} size={38} />
                        <View style={styles.currentInfo}>
                          <Text variant="titleSmall" numberOfLines={1} style={styles.currentName}>
                            {member.name}
                          </Text>
                          <Text variant="bodySmall" numberOfLines={1} style={styles.currentMeta}>
                            {member.plan} · {member.lastVisit}
                          </Text>
                        </View>
                        <MaterialCommunityIcons
                          name="check-circle"
                          size={20}
                          color={colors.success}
                        />
                      </View>
                    ))
                  )}
                  {visibleCheckedInMembers.length < checkedInMembers.length ? (
                    <LiquidGlassButton
                      size="small"
                      variant="tinted"
                      onPress={() =>
                        setVisibleCheckedInCount((count) => count + MEMBER_PAGE_SIZE)
                      }
                    >
                      Show more check-ins
                    </LiquidGlassButton>
                  ) : null}
                </Panel>
              </View>

              <Panel tonal style={styles.qrNotice}>
                {scannerOpen ? (
                  <>
                    <CameraView
                      style={styles.camera}
                      facing="back"
                      barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                      onBarcodeScanned={scanning ? undefined : ({ data }) => void handleQrScan(data)}
                    />
                    <LiquidGlassButton
                      variant="tinted"
                      onPress={() => setScannerOpen(false)}
                    >
                      Close scanner
                    </LiquidGlassButton>
                  </>
                ) : (
                  <>
                    <View style={styles.qrCopy}>
                      <Text variant="titleSmall" style={styles.qrTitle}>
                        Scan a member pass
                      </Text>
                      <Text variant="bodySmall" style={styles.qrSubtitle}>
                        Pass codes expire after 30 seconds and can only be used once.
                      </Text>
                    </View>
                    <LiquidGlassButton
                      icon="qrcode-scan"
                      onPress={() => void openScanner()}
                    >
                      Open scanner
                    </LiquidGlassButton>
                  </>
                )}
              </Panel>

              {queuedCheckIns.length ? (
                <Panel style={styles.pendingPanel}>
                  <SectionHeading
                    title="Offline check-ins"
                    action={`${queuedCheckIns.filter((entry) => entry.status === "pending").length} pending`}
                  />
                  {queuedCheckIns.map((entry) => {
                    const memberName = members.find((member) => member.id === entry.memberId)?.name
                      ?? `Member ${entry.memberId.slice(0, 8)}`;
                    return (
                      <View key={entry.id} style={styles.pendingRow}>
                        <View style={styles.pendingCopy}>
                          <Text variant="titleSmall" style={styles.currentName}>{memberName}</Text>
                          <Text variant="bodySmall" style={styles.currentMeta}>
                            {new Date(entry.checkedInAt).toLocaleString()} · {entry.status === "pending" ? "Pending sync" : "Needs review"}
                          </Text>
                          {entry.error ? <Text variant="bodySmall" style={styles.errorText}>{entry.error}</Text> : null}
                        </View>
                        {entry.status === "rejected" ? (
                          <LiquidGlassButton
                            size="small"
                            variant="tinted"
                            disabled={syncingQueuedCheckIns}
                            onPress={() => void retryRejectedCheckIn(entry)}
                          >
                            Retry
                          </LiquidGlassButton>
                        ) : null}
                      </View>
                    );
                  })}
                  {networkAvailable && queuedCheckIns.some((entry) => entry.status === "pending") ? (
                    <LiquidGlassButton
                      size="small"
                      variant="tinted"
                      loading={syncingQueuedCheckIns}
                      disabled={syncingQueuedCheckIns}
                      onPress={() => void syncQueuedCheckIns()}
                    >
                      Sync pending check-ins
                    </LiquidGlassButton>
                  ) : null}
                </Panel>
              ) : null}
            </View>
          </View>
        </MotionFadeSlide>
        )}
      </ScrollView>

      <Snackbar
        visible={Boolean(snackbar)}
        onDismiss={() => setSnackbar(null)}
        duration={3000}
        action={{ label: "OK", onPress: () => setSnackbar(null) }}
      >
        {snackbar}
      </Snackbar>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "transparent",
    },
    summaryCard: {
      padding: 20,
      gap: 18,
    },
    summaryTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    summaryLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    summaryIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: withAlpha(palette.primary, 0.22),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: withAlpha(palette.primary, 0.28),
      alignItems: "center",
      justifyContent: "center",
    },
    summaryNumber: {
      color: palette.onSurface,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    summaryLabel: {
      color: palette.onSurfaceVariant,
    },
    openPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 5,
      backgroundColor: palette.surfaceContainer,
      borderRadius: radius.small,
    },
    openDot: {
      width: 7,
      height: 7,
      borderRadius: radius.pill,
      backgroundColor: palette.success,
    },
    openText: {
      color: palette.onSurfaceVariant,
      fontWeight: "500",
    },
    progressBlock: {
      gap: 8,
    },
    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    progressLabel: {
      color: palette.onSurfaceVariant,
    },
    progressValue: {
      color: palette.onSurface,
      fontVariant: ["tabular-nums"],
      fontWeight: "600",
    },
    progressBar: {
      height: 8,
      borderRadius: 4,
      backgroundColor: withAlpha(palette.onSurface, 0.12),
    },
    errorBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
    },
    errorText: {
      flex: 1,
      color: palette.error,
    },
    offlineNotice: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      padding: 14,
      backgroundColor: withAlpha(palette.primary, 0.18),
    },
    offlineCopy: { flex: 1, gap: 4 },
    offlineTitle: { color: palette.onSurface, fontWeight: "700" },
    offlineText: { color: palette.onSurfaceVariant, lineHeight: 19 },
    mainGrid: {
      gap: 20,
    },
    mainGridDesktop: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 20,
    },
    leftCol: {
      gap: 16,
    },
    leftColDesktop: {
      flex: 1.4,
    },
    rightCol: {
      gap: 16,
    },
    rightColDesktop: {
      flex: 1,
    },
    statePanel: {
      paddingVertical: 28,
      alignItems: "center",
    },
    memberList: {
      gap: 10,
    },
    memberCard: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 12,
    },
    checkinFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: 10,
      borderTopColor: palette.outlineVariant,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    planText: {
      color: palette.onSurfaceVariant,
    },
    todayPanel: {
      paddingHorizontal: 16,
      paddingVertical: 4,
    },
    currentRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      borderBottomColor: palette.outlineVariant,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    currentRowLast: {
      borderBottomWidth: 0,
    },
    currentInfo: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    currentName: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    currentMeta: {
      color: palette.onSurfaceVariant,
    },
    qrNotice: {
      gap: 12,
      padding: 16,
    },
    pendingPanel: { padding: 16, gap: 10 },
    pendingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 8,
      borderBottomColor: palette.outlineVariant,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    pendingCopy: { flex: 1, gap: 2 },
    camera: {
      width: "100%",
      height: 280,
      overflow: "hidden",
      borderRadius: radius.medium,
    },
    qrCopy: {
      flex: 1,
      gap: 3,
    },
    qrTitle: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    qrSubtitle: {
      color: palette.onSurfaceVariant,
      lineHeight: 19,
    },
  });
