import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import {
  cancelMembershipAutoPay,
  createMemberCheckInCode,
  getMemberPortalAccount,
  getMyMembershipOrders,
  MemberPortalAccount,
  MembershipOrderSummary,
} from "../../src/backend";
import { useAuth } from "../../src/auth";
import { AppleBentoCard, AppleChevronLink } from "../../src/apple-ui";
import { Panel, useResponsiveLayout } from "../../src/components";
import { HairlineFigure } from "../../src/hairline";
import { LiquidGlassButton, LiquidGlassIconButton } from "../../src/liquid-glass";
import { MemberAppShell } from "../../src/member-shell";
import { AppleScrollReveal, motionDuration, MotionFadeSlide } from "../../src/motion";
import { PortalSkeleton, SkeletonBlock } from "../../src/skeleton";
import { QrCode } from "../../src/qr-code";
import { CurvedSheetTop, WaveRibbonBackground } from "../../src/pulse-wave";
import { fontFamilies, glassElevation, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function MemberPortalScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { isDesktop } = useResponsiveLayout();
  const { session, isAdmin, loading: authLoading } = useAuth();
  const [account, setAccount] = useState<MemberPortalAccount | null>(null);
  const [orders, setOrders] = useState<MembershipOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
  const [checkInCode, setCheckInCode] = useState<string | null>(null);
  const [checkInCodeExpiresAt, setCheckInCodeExpiresAt] = useState<string | null>(null);
  const [checkInCodeLoading, setCheckInCodeLoading] = useState(false);
  const [checkInCodeError, setCheckInCodeError] = useState<string | null>(null);
  const [checkInCodeSeconds, setCheckInCodeSeconds] = useState(0);
  const checkInCodeRequestRef = useRef(false);
  const checkInCodeExpiryRef = useRef<number | null>(null);
  const [cancellingAutoPay, setCancellingAutoPay] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;
    setError(null);
    if (!hasLoadedRef.current) setLoading(true);
    try {
      const [nextAccount, nextOrders] = await Promise.all([
        getMemberPortalAccount(),
        getMyMembershipOrders(),
      ]);
      setAccount(nextAccount);
      setOrders(nextOrders);
      hasLoadedRef.current = true;
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your membership.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => void refresh(), [refresh]));

  const refreshCheckInCode = useCallback(async () => {
    if (checkInCodeRequestRef.current) return;
    checkInCodeRequestRef.current = true;
    setCheckInCodeLoading(true);
    setCheckInCodeError(null);
    try {
      const result = await createMemberCheckInCode();
      setCheckInCode(result.code);
      setCheckInCodeExpiresAt(result.expiresAt);
    } catch (codeError) {
      setCheckInCodeError(
        codeError instanceof Error ? codeError.message : "Could not load a check-in code.",
      );
    } finally {
      checkInCodeRequestRef.current = false;
      setCheckInCodeLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!account || account.status === "Expired") {
        setCheckInCode(null);
        setCheckInCodeExpiresAt(null);
        setCheckInCodeError(null);
        return;
      }

      void refreshCheckInCode();
      const refreshInterval = setInterval(() => void refreshCheckInCode(), 20_000);
      return () => clearInterval(refreshInterval);
    }, [account?.id, account?.status, refreshCheckInCode]),
  );

  useEffect(() => {
    if (!checkInCodeExpiresAt) {
      checkInCodeExpiryRef.current = null;
      setCheckInCodeSeconds(0);
      return;
    }

    checkInCodeExpiryRef.current = Date.parse(checkInCodeExpiresAt);
    const updateRemaining = () => {
      const expiresAt = checkInCodeExpiryRef.current;
      setCheckInCodeSeconds(
        expiresAt ? Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)) : 0,
      );
    };
    updateRemaining();
    const countdown = setInterval(updateRemaining, 1000);
    return () => clearInterval(countdown);
  }, [checkInCodeExpiresAt]);

  if (!authLoading && isAdmin) return <Redirect href="/(tabs)" />;
  if (!authLoading && !session) return <Redirect href="/customer/login" />;

  const emailVerified = Boolean(session?.user.email_confirmed_at);
  const phoneVerified = Boolean(session?.user.phone_confirmed_at);
  const isActive = account?.status !== "Expired";
  const currentAutoPay = orders.find(
    (order) =>
      order.autoRenew &&
      order.status !== "failed" &&
      order.status !== "cancelled" &&
      ["pending", "active", "cancel_at_cycle_end"].includes(order.autoRenewStatus),
  );
  const canCancelAutoPay = Boolean(
    currentAutoPay &&
      ["pending", "active"].includes(currentAutoPay.autoRenewStatus),
  );

  const openPlans = () => {
    if (!emailVerified || !phoneVerified) {
      router.push("/customer/verify");
      return;
    }
    router.push("/customer");
  };

  const stopAutoPay = async () => {
    if (!currentAutoPay) return;
    setNotice(null);
    setCancellingAutoPay(true);
    try {
      const { cancelAtCycleEnd } = await cancelMembershipAutoPay(currentAutoPay.id);
      setNotice(
        cancelAtCycleEnd
          ? "Auto-pay cancellation is scheduled for the end of the current membership term."
          : "Auto-pay setup was cancelled.",
      );
      await refresh();
    } catch (cancelError) {
      setNotice(cancelError instanceof Error ? cancelError.message : "Could not cancel auto-pay.");
    } finally {
      setCancellingAutoPay(false);
    }
  };

  const greetingName = account?.displayName ? `, ${account.displayName.split(" ")[0]}` : "";

  return (
    <MemberAppShell
      eyebrow="Home"
      title={`Welcome${greetingName}`}
      subtitle="Your active membership, renewal status, and workout feed."
      action={
        <LiquidGlassIconButton
          icon="refresh"
          size={36}
          iconSize={18}
          accessibilityLabel="Refresh membership"
          onPress={() => void refresh()}
        />
      }
    >
      {loading || authLoading ? (
        <PortalSkeleton isDesktop={isDesktop} />
      ) : error && !hasLoadedRef.current ? (
        <Panel style={styles.statePanel}>
          <MaterialCommunityIcons name="cloud-alert-outline" size={30} color={colors.error} />
          <Text variant="titleMedium" style={styles.cardTitle}>Could not load your account</Text>
          <Text variant="bodyMedium" style={styles.error}>{error}</Text>
          <LiquidGlassButton variant="tinted" onPress={() => void refresh()}>Try again</LiquidGlassButton>
        </Panel>
      ) : !account ? (
        <MotionFadeSlide delay={40} duration={motionDuration.long1} offset={16}>
          <AppleBentoCard style={styles.emptyPanel}>
            <HairlineFigure kind="checkin" plateColor={colors.surfaceContainerHigh} height={150} />
            <Text style={styles.cardTitle}>Your account is ready</Text>
            <Text style={[styles.subtitle, styles.centeredText]}>
              Choose a membership to get started. Your pass and community access unlock as soon as payment settles.
            </Text>
            {!emailVerified || !phoneVerified ? (
              <View style={styles.verifyNotice}>
                <MaterialCommunityIcons name="shield-check-outline" size={20} color={colors.onPrimaryContainer} />
                <Text variant="bodySmall" style={styles.verifyText}>
                  Verify your email and phone before checkout.
                </Text>
              </View>
            ) : null}
            {currentAutoPay && canCancelAutoPay ? (
              <View style={styles.autoPaySummary}>
                <View style={styles.autoPayCopy}>
                  <Text variant="labelLarge" style={styles.cardSubTitle}>Auto-pay setup is pending</Text>
                  <Text variant="bodySmall" style={styles.subtitle}>
                    You can stop this subscription setup before completing authorization.
                  </Text>
                </View>
                <LiquidGlassButton
                  variant="ghost"
                  size="small"
                  loading={cancellingAutoPay}
                  disabled={cancellingAutoPay}
                  onPress={() => void stopAutoPay()}
                >
                  Turn off
                </LiquidGlassButton>
              </View>
            ) : null}
            <LiquidGlassButton variant="primary" trailingIcon="arrow-right" onPress={openPlans}>
              Browse memberships
            </LiquidGlassButton>
          </AppleBentoCard>
        </MotionFadeSlide>
      ) : (
        <>
          <MotionFadeSlide delay={40} duration={motionDuration.long1} offset={16}>
            <View style={[styles.membershipShell, account.status === "Expired" && styles.expiredCard]}>
              <View style={styles.membershipWaveTop}>
                <WaveRibbonBackground />
                <View style={styles.membershipWaveContent}>
                  <View style={styles.membershipHeader}>
                    <View style={styles.membershipCopy}>
                      <Text style={styles.waveEyebrow}>
                        {account.status === "Expired"
                          ? "Expired membership"
                          : account.status === "Due soon"
                            ? "Membership ending soon"
                            : "Active pass"}
                      </Text>
                      <Text style={styles.wavePlanTitle}>{account.plan}</Text>
                    </View>
                    <View style={[
                      styles.statusPill,
                      {
                        backgroundColor: account.status === "Expired"
                          ? "rgba(254, 226, 226, 0.94)"
                          : "rgba(236, 253, 243, 0.94)",
                      },
                    ]}>
                      <View style={[
                        styles.statusDot,
                        { backgroundColor: account.status === "Expired" ? colors.error : colors.success },
                      ]} />
                      <Text style={[
                        styles.statusText,
                        { color: account.status === "Expired" ? "#B42318" : "#027A48" },
                      ]}>
                        {account.status}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.membershipWaveLip}>
                  <CurvedSheetTop fill={colors.surface} height={24} />
                </View>
              </View>

              <View style={[styles.membershipBody, isDesktop && styles.membershipSplitDesktop]}>
                <View style={styles.membershipMain}>
                  <View style={styles.expiryRow}>
                    <MaterialCommunityIcons name="calendar-check-outline" size={18} color={colors.onSurfaceVariant} />
                    <Text style={styles.expiryText}>
                      {account.status === "Expired" ? "Expired on " : "Valid through "}
                      {new Date(`${account.membershipExpiresAt}T00:00:00`).toLocaleDateString()}
                    </Text>
                  </View>

                  {currentAutoPay ? (
                    <View style={styles.autoPaySummary}>
                      <View style={styles.autoPayCopy}>
                        <Text variant="labelLarge" style={styles.cardSubTitle}>
                          {currentAutoPay.autoRenewStatus === "cancel_at_cycle_end"
                            ? "Auto-pay ends after this cycle"
                            : currentAutoPay.autoRenewStatus === "pending"
                              ? "Auto-pay setup pending"
                              : "Auto-pay active"}
                        </Text>
                        <Text variant="bodySmall" style={styles.subtitle}>
                          {currentAutoPay.autoRenewStatus === "cancel_at_cycle_end"
                            ? "Your current membership remains active through its expiry date."
                            : currentAutoPay.autoRenewStatus === "pending"
                              ? "Complete authorization in Razorpay to activate renewals."
                              : "Your selected membership term renews automatically."}
                        </Text>
                      </View>
                      {canCancelAutoPay ? (
                        <LiquidGlassButton
                          variant="ghost"
                          size="small"
                          loading={cancellingAutoPay}
                          disabled={cancellingAutoPay}
                          onPress={() => void stopAutoPay()}
                        >
                          Turn off
                        </LiquidGlassButton>
                      ) : null}
                    </View>
                  ) : null}

                  <View style={styles.membershipActions}>
                    <LiquidGlassButton variant="primary" onPress={openPlans}>
                      {account.status === "Expired" ? "Renew membership" : "Change or extend plan"}
                    </LiquidGlassButton>
                    {isActive ? (
                      <LiquidGlassButton
                        variant="outline"
                        onPress={() => router.replace("/customer/community")}
                      >
                        Open workouts
                      </LiquidGlassButton>
                    ) : null}
                  </View>
                </View>

                {isDesktop ? (
                  <View style={styles.membershipVisual}>
                    <HairlineFigure kind="pulse" plateColor={colors.surfaceContainerHigh} height={175} />
                  </View>
                ) : null}
              </View>
            </View>
          </MotionFadeSlide>

          {isActive ? (
            <AppleBentoCard style={styles.checkinPassCard}>
              <Text variant="titleMedium" style={styles.cardTitle}>Live check-in pass</Text>
              <Text variant="bodySmall" style={styles.subtitle}>
                Show this rotating code to gym staff. Each code expires after 30 seconds and works once.
              </Text>
              {checkInCode && checkInCodeSeconds > 0 ? (
                <View style={styles.checkinQr}>
                  <QrCode value={checkInCode} size={220} />
                </View>
              ) : (
                <View style={styles.checkinQr}>
                  <SkeletonBlock width={184} height={184} borderRadius={radius.small} />
                </View>
              )}
              <Text
                variant="bodySmall"
                style={checkInCodeError ? styles.error : styles.checkinPassStatus}
              >
                {checkInCodeError
                  ? checkInCodeError
                  : checkInCode && checkInCodeSeconds > 0
                    ? `Refreshes in ${checkInCodeSeconds} seconds`
                    : checkInCodeLoading
                      ? "Creating a secure pass..."
                      : "Pass expired. Refresh to continue."}
              </Text>
              <LiquidGlassButton
                icon="refresh"
                variant="tinted"
                size="small"
                loading={checkInCodeLoading}
                disabled={checkInCodeLoading}
                onPress={() => void refreshCheckInCode()}
              >
                Refresh pass
              </LiquidGlassButton>
            </AppleBentoCard>
          ) : null}

          <AppleScrollReveal delay={80} offset={20}>
            <View style={styles.featureGrid}>
              <AppleBentoCard style={styles.featureCard}>
                <HairlineFigure kind="barbell" plateColor={colors.surfaceContainerHigh} height={135} />
                <Text style={styles.cardTitle}>Workout community</Text>
                <Text style={styles.subtitle}>
                  Share workout photos and videos, like sessions, and comment with active members.
                </Text>
                <View style={styles.featureAction}>
                  <LiquidGlassButton
                    variant={isActive ? "primary" : "tinted"}
                    size="small"
                    disabled={!isActive}
                    onPress={() => router.replace("/customer/community")}
                  >
                    {isActive ? "Open workouts" : "Renew to join"}
                  </LiquidGlassButton>
                </View>
              </AppleBentoCard>

              <AppleBentoCard style={styles.featureCard}>
                <HairlineFigure kind="shield" plateColor={colors.surfaceContainerHigh} height={135} />
                <Text style={styles.cardTitle}>Member profile</Text>
                <Text style={styles.subtitle}>
                  Update your handle, bio, and profile photo shown across the community feed.
                </Text>
                <View style={styles.featureAction}>
                  <AppleChevronLink
                    label="Edit profile"
                    size="small"
                    onPress={() => router.replace("/customer/profile")}
                  />
                </View>
              </AppleBentoCard>
            </View>
          </AppleScrollReveal>
        </>
      )}

      {error && hasLoadedRef.current ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.error}>{notice}</Text> : null}
    </MemberAppShell>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  subtitle: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  centeredText: { textAlign: "center", maxWidth: 440 },
  statePanel: { minHeight: 180, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  emptyPanel: { alignItems: "center", gap: 14, padding: 28, width: "100%" },
  cardTitle: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  cardSubTitle: {
    color: palette.onSurface,
    fontFamily: fontFamilies.medium,
    fontWeight: "600",
  },
  eyebrow: {
    color: palette.onPrimaryContainer,
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    fontWeight: "600",
  },
  planTitle: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    fontWeight: "700",
  },
  verifyNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: radius.small,
    backgroundColor: palette.surfaceContainer,
    width: "100%",
  },
  verifyText: { color: palette.onSurfaceVariant, flex: 1 },
  membershipShell: {
    borderRadius: radius.card,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: withAlpha(palette.primary, 0.22),
    overflow: "hidden",
    ...(glassElevation("light", 2) as Record<string, unknown>),
  },
  membershipWaveTop: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#1B1E6B",
  },
  membershipWaveContent: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 34,
    zIndex: 2,
  },
  membershipWaveLip: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 3,
  },
  waveEyebrow: {
    color: "rgba(255, 255, 255, 0.85)",
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    fontWeight: "600",
  },
  wavePlanTitle: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    fontWeight: "700",
  },
  membershipBody: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 20,
  },
  expiredCard: { borderColor: withAlpha(palette.error, 0.4) },
  membershipSplit: { gap: 20 },
  membershipSplitDesktop: { flexDirection: "row", alignItems: "center" },
  membershipMain: { flex: 1.3, gap: 14 },
  membershipVisual: { flex: 0.9, alignItems: "center", justifyContent: "center" },
  membershipHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  membershipCopy: { gap: 2, flex: 1, minWidth: 0 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 7, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 },
  statusDot: { width: 7, height: 7, borderRadius: radius.pill },
  statusText: { fontFamily: fontFamilies.medium, fontSize: 12, fontWeight: "600" },
  expiryRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  expiryText: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  membershipActions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 2 },
  autoPaySummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.medium,
    backgroundColor: palette.surfaceContainer,
  },
  autoPayCopy: { flex: 1, gap: 2 },
  featureGrid: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  featureCard: { flex: 1, minWidth: 260, padding: 22, gap: 10 },
  checkinPassCard: { alignItems: "center", padding: 22, gap: 12 },
  checkinQr: {
    width: 228,
    height: 228,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: radius.medium,
  },
  checkinPassStatus: { color: palette.onSurfaceVariant, textAlign: "center" },
  featureAction: { marginTop: 4, alignItems: "flex-start" },
  error: { color: palette.error, fontSize: 13 },
});
