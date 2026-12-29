import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Text } from "react-native-paper";
import {
  cancelMembershipAutoPay,
  getMemberPortalAccount,
  getMyMembershipOrders,
  MemberPortalAccount,
  MembershipOrderSummary,
} from "../../src/backend";
import { useAuth } from "../../src/auth";
import { BrandMark, Panel } from "../../src/components";
import { LiquidGlassButton, LiquidGlassIconButton } from "../../src/liquid-glass";
import { createCommonStyles, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function MemberPortalScreen() {
  const router = useRouter();
  const { colors, mode, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { session, isAdmin, loading: authLoading, signOut } = useAuth();
  const [account, setAccount] = useState<MemberPortalAccount | null>(null);
  const [orders, setOrders] = useState<MembershipOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingAutoPay, setCancellingAutoPay] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;
    setError(null);
    setLoading(true);
    try {
      const [nextAccount, nextOrders] = await Promise.all([
        getMemberPortalAccount(),
        getMyMembershipOrders(),
      ]);
      setAccount(nextAccount);
      setOrders(nextOrders);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your membership.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => void refresh(), [refresh]));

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

  const handleSignOut = async () => {
    setNotice(null);
    try {
      await signOut();
      router.replace("/customer");
    } catch (signOutError) {
      setNotice(signOutError instanceof Error ? signOutError.message : "Could not sign out.");
    }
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

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[commonStyles.page, commonStyles.pageWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.nav}>
          <View style={styles.brand}>
            <BrandMark size={38} />
            <View>
              <Text variant="titleMedium" style={styles.brandName}>Pulse Club</Text>
              <Text variant="labelSmall" style={styles.brandSub}>Member space</Text>
            </View>
          </View>
          <View style={styles.actions}>
            <LiquidGlassIconButton
              icon={mode === "dark" ? "white-balance-sunny" : "weather-night"}
              accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} theme`}
              onPress={toggleTheme}
            />
            <LiquidGlassIconButton
              icon="logout"
              accessibilityLabel="Sign out"
              onPress={() => void handleSignOut()}
            />
          </View>
        </View>

        <View style={styles.welcome}>
          <View>
            <Text variant="labelLarge" style={styles.eyebrow}>YOUR MEMBERSHIP</Text>
            <Text variant="headlineLarge" style={styles.title}>
              Welcome{account?.displayName ? `, ${account.displayName.split(" ")[0]}` : ""}
            </Text>
            <Text variant="bodyLarge" style={styles.subtitle}>
              Your training, membership, and community in one place.
            </Text>
          </View>
          <LiquidGlassIconButton
            icon="refresh"
            accessibilityLabel="Refresh membership"
            onPress={() => void refresh()}
          />
        </View>

        {loading || authLoading ? (
          <Panel style={styles.statePanel}><ActivityIndicator color={colors.primary} /></Panel>
        ) : error ? (
          <Panel style={styles.statePanel}>
            <MaterialCommunityIcons name="cloud-alert-outline" size={30} color={colors.error} />
            <Text variant="titleMedium" style={styles.cardTitle}>Could not load your account</Text>
            <Text variant="bodyMedium" style={styles.error}>{error}</Text>
            <LiquidGlassButton variant="tinted" onPress={() => void refresh()}>Try again</LiquidGlassButton>
          </Panel>
        ) : !account ? (
          <Panel style={styles.emptyPanel}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="card-account-details-outline" size={28} color={colors.primary} />
            </View>
            <Text variant="headlineSmall" style={styles.cardTitle}>Your account is ready</Text>
            <Text variant="bodyMedium" style={styles.subtitle}>
              Choose a membership to get started. Your membership will appear here after payment is confirmed.
            </Text>
            {!emailVerified || !phoneVerified ? (
              <View style={styles.verifyNotice}>
                <MaterialCommunityIcons name="shield-check-outline" size={20} color={colors.primary} />
                <Text variant="bodySmall" style={styles.verifyText}>
                  Verify your email and phone before checkout.
                </Text>
              </View>
            ) : null}
            {currentAutoPay && canCancelAutoPay ? (
              <View style={styles.autoPaySummary}>
                <View style={styles.autoPayCopy}>
                  <Text variant="labelLarge" style={styles.cardTitle}>Auto-pay setup is pending</Text>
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
          </Panel>
        ) : (
          <>
            <Panel style={[styles.membershipCard, account.status === "Expired" && styles.expiredCard]}>
              <View style={styles.membershipHeader}>
                <View style={styles.membershipCopy}>
                  <Text variant="labelLarge" style={styles.eyebrow}>CURRENT PLAN</Text>
                  <Text variant="headlineMedium" style={styles.cardTitle}>{account.plan}</Text>
                </View>
                <View style={[
                  styles.statusPill,
                  { backgroundColor: withAlpha(account.status === "Expired" ? colors.error : colors.primary, 0.1) },
                ]}>
                  <View style={[
                    styles.statusDot,
                    { backgroundColor: account.status === "Expired" ? colors.error : colors.primary },
                  ]} />
                  <Text variant="labelMedium" style={[
                    styles.statusText,
                    { color: account.status === "Expired" ? colors.error : colors.primary },
                  ]}>
                    {account.status}
                  </Text>
                </View>
              </View>
              <View style={styles.expiryRow}>
                <MaterialCommunityIcons name="calendar-check-outline" size={19} color={colors.onSurfaceVariant} />
                <Text variant="bodyMedium" style={styles.subtitle}>
                  {account.status === "Expired" ? "Expired on " : "Valid through "}
                  {new Date(`${account.membershipExpiresAt}T00:00:00`).toLocaleDateString()}
                </Text>
              </View>
              {currentAutoPay ? (
                <View style={styles.autoPaySummary}>
                  <View style={styles.autoPayCopy}>
                    <Text variant="labelLarge" style={styles.cardTitle}>
                      {currentAutoPay.autoRenewStatus === "cancel_at_cycle_end"
                        ? "Auto-pay will stop at the end of this term"
                        : currentAutoPay.autoRenewStatus === "pending"
                          ? "Auto-pay setup is pending"
                          : "Auto-pay is on"}
                    </Text>
                    <Text variant="bodySmall" style={styles.subtitle}>
                      {currentAutoPay.autoRenewStatus === "cancel_at_cycle_end"
                        ? "Your current membership remains available through its expiry date."
                        : currentAutoPay.autoRenewStatus === "pending"
                          ? "Complete subscription setup in Razorpay to authorize renewals."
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
                <LiquidGlassButton
                  variant="tinted"
                  onPress={() => router.push("/customer/profile")}
                >
                  Manage profile
                </LiquidGlassButton>
              </View>
            </Panel>

            <View style={styles.sectionHeader}>
              <Text variant="headlineSmall" style={styles.cardTitle}>Member space</Text>
              <Text variant="bodySmall" style={styles.subtitle}>
                Connect with other Pulse Club members.
              </Text>
            </View>
            <View style={styles.featureGrid}>
              <Panel style={styles.featureCard}>
                <View style={styles.featureIcon}>
                  <MaterialCommunityIcons name="account-edit-outline" size={22} color={colors.primary} />
                </View>
                <Text variant="titleMedium" style={styles.cardTitle}>Your profile</Text>
                <Text variant="bodySmall" style={styles.subtitle}>
                  Update your member details, photo, and bio.
                </Text>
                <LiquidGlassButton variant="ghost" onPress={() => router.push("/customer/profile")}>
                  Edit profile
                </LiquidGlassButton>
              </Panel>
              <Panel style={styles.featureCard}>
                <View style={styles.featureIcon}>
                  <MaterialCommunityIcons name="account-group-outline" size={22} color={colors.primary} />
                </View>
                <Text variant="titleMedium" style={styles.cardTitle}>Workout community</Text>
                <Text variant="bodySmall" style={styles.subtitle}>
                  Share progress photos and videos with active members.
                </Text>
                <LiquidGlassButton
                  variant={isActive ? "primary" : "tinted"}
                  disabled={!isActive}
                  onPress={() => router.push("/customer/community")}
                >
                  {isActive ? "Open community" : "Renew to join"}
                </LiquidGlassButton>
              </Panel>
            </View>
          </>
        )}
        {notice ? <Text variant="bodySmall" style={styles.error}>{notice}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandName: { color: palette.onSurface, fontWeight: "700" },
  brandSub: { color: palette.onSurfaceVariant },
  actions: { flexDirection: "row", gap: 8 },
  welcome: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 24 },
  eyebrow: { color: palette.primary, fontWeight: "700", letterSpacing: 0.6 },
  title: { color: palette.onSurface, fontWeight: "700", marginTop: 4 },
  subtitle: { color: palette.onSurfaceVariant, lineHeight: 22 },
  statePanel: { minHeight: 180, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  emptyPanel: { alignItems: "center", gap: 16, padding: 32, maxWidth: 720, alignSelf: "center", width: "100%" },
  emptyIcon: { width: 58, height: 58, borderRadius: radius.large, backgroundColor: withAlpha(palette.primary, 0.1), alignItems: "center", justifyContent: "center" },
  cardTitle: { color: palette.onSurface, fontWeight: "700" },
  verifyNotice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.small, backgroundColor: palette.surfaceContainer, width: "100%" },
  verifyText: { color: palette.onSurfaceVariant, flex: 1 },
  membershipCard: { padding: 24, gap: 18, borderColor: withAlpha(palette.primary, 0.28), borderWidth: StyleSheet.hairlineWidth },
  expiredCard: { borderColor: withAlpha(palette.error, 0.3) },
  membershipHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  membershipCopy: { gap: 3 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 7, borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 11 },
  statusDot: { width: 7, height: 7, borderRadius: radius.pill },
  statusText: { fontWeight: "600" },
  expiryRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  membershipActions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  autoPaySummary: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.medium, backgroundColor: palette.surfaceContainer },
  autoPayCopy: { flex: 1, gap: 3 },
  sectionHeader: { gap: 4, marginTop: 28, marginBottom: 14 },
  featureGrid: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  featureCard: { flex: 1, minWidth: 260, padding: 20, gap: 12 },
  featureIcon: { width: 42, height: 42, borderRadius: radius.medium, backgroundColor: withAlpha(palette.primary, 0.1), alignItems: "center", justifyContent: "center" },
  error: { color: palette.error },
});
