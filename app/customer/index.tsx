import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Text } from "react-native-paper";
import {
  createMembershipCheckout,
  CustomerPlan,
  CustomerPlanTerm,
  getCustomerPlans,
  getMembershipOrderStatus,
} from "../../src/backend";
import { BrandMark, Panel, useResponsiveLayout } from "../../src/components";
import { LiquidGlassButton, LiquidGlassIconButton } from "../../src/liquid-glass";
import { MotionSpringPress } from "../../src/motion";
import { isSupabaseConfigured } from "../../src/supabase";
import { createCommonStyles, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";
import { useAuth } from "../../src/auth";

const MONTH_CHOICES = [1, 3, 6, 12] as const;

function formatRupees(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export default function CustomerPlansScreen() {
  const router = useRouter();
  const { colors, mode, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isDesktop, isWide } = useResponsiveLayout();
  const { session } = useAuth();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [plans, setPlans] = useState<CustomerPlan[]>([]);
  const [selectedMonths, setSelectedMonths] = useState<Record<string, number>>({});
  const [autoRenew, setAutoRenew] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [checkoutTermId, setCheckoutTermId] = useState<string | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [membershipsY, setMembershipsY] = useState(0);
  const checkingPaymentRef = useRef(false);
  const orderStorageKey = session
    ? `pulse-club-pending-order:${session.user.id}`
    : null;

  const refresh = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const nextPlans = await getCustomerPlans();
      setPlans(nextPlans);
      const pendingTermId = session?.user.user_metadata?.selected_plan_term_id;
      if (typeof pendingTermId === "string") {
        const selectedPlan = nextPlans.find((plan) =>
          plan.terms.some((term) => term.id === pendingTermId),
        );
        const selectedTerm = selectedPlan?.terms.find((term) => term.id === pendingTermId);
        if (selectedPlan && selectedTerm) {
          setSelectedMonths((current) => ({
            ...current,
            [selectedPlan.id]: selectedTerm.durationMonths,
          }));
        }
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load memberships.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => void refresh(), [refresh]));

  useEffect(() => {
    if (!orderStorageKey) return;
    let active = true;
    void AsyncStorage.getItem(orderStorageKey)
      .then((orderId) => {
        if (active && orderId) setPendingOrderId(orderId);
      })
      .catch((storageError: unknown) => {
        if (active) {
          setError(storageError instanceof Error
            ? `Could not restore the pending checkout: ${storageError.message}`
            : "Could not restore the pending checkout.");
        }
      });
    return () => {
      active = false;
    };
  }, [orderStorageKey]);

  const checkPaymentStatus = useCallback(async (orderId = pendingOrderId) => {
    if (!orderId || checkingPaymentRef.current) return;
    checkingPaymentRef.current = true;
    setCheckingPayment(true);
    setError(null);
    try {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const status = await getMembershipOrderStatus(orderId);
        if (status === "paid") {
          setPendingOrderId(null);
          setNotice("Payment confirmed. Opening your member account.");
          if (orderStorageKey) {
            try {
              await AsyncStorage.removeItem(orderStorageKey);
            } catch (storageError) {
              console.error("Could not clear the completed checkout reference:", storageError);
            }
          }
          router.replace("/customer/portal");
          return;
        }
        if (status === "failed" || status === "cancelled") {
          setPendingOrderId(null);
          setNotice("This checkout was not completed. You can choose a membership and try again.");
          if (orderStorageKey) {
            try {
              await AsyncStorage.removeItem(orderStorageKey);
            } catch (storageError) {
              console.error("Could not clear the incomplete checkout reference:", storageError);
            }
          }
          return;
        }
        if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      setNotice("Payment is still awaiting confirmation. Check again in a moment.");
    } catch (statusError) {
      setError(statusError instanceof Error
        ? `Could not check payment status: ${statusError.message}`
        : "Could not check payment status.");
    } finally {
      checkingPaymentRef.current = false;
      setCheckingPayment(false);
    }
  }, [orderStorageKey, pendingOrderId, router]);

  useEffect(() => {
    if (!pendingOrderId) return;
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkPaymentStatus(pendingOrderId);
    });
    const onWindowFocus = () => void checkPaymentStatus(pendingOrderId);
    if (Platform.OS === "web") window.addEventListener("focus", onWindowFocus);
    return () => {
      appStateSubscription.remove();
      if (Platform.OS === "web") window.removeEventListener("focus", onWindowFocus);
    };
  }, [checkPaymentStatus, pendingOrderId]);

  const buyPlan = async (term: CustomerPlanTerm) => {
    setError(null);
    setNotice(null);
    if (!term.pricePaise) {
      setError("This membership is not available for purchase yet. The gym is setting its INR price.");
      return;
    }
    if (!session) {
      router.push({
        pathname: "/customer/signup",
        params: { planTermId: term.id },
      });
      return;
    }

    if (!session.user.email_confirmed_at || !session.user.phone_confirmed_at) {
      router.push("/customer/verify");
      return;
    }

    setCheckoutTermId(term.id);
    try {
      const { orderId, checkoutUrl } = await createMembershipCheckout({
        planTermId: term.id,
        autoRenew: Boolean(autoRenew[term.id]) && term.autoRenewEnabled,
      });
      if (!orderStorageKey) throw new Error("Sign in again before starting checkout.");
      await AsyncStorage.setItem(orderStorageKey, orderId);
      setPendingOrderId(orderId);
      await Linking.openURL(checkoutUrl);
      setNotice("Checkout opened. Return here after payment; we’ll check for confirmation.");
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : "Could not start checkout.");
    } finally {
      setCheckoutTermId(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[commonStyles.page, isWide && commonStyles.pageWide]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.nav}>
          <View style={styles.brand}>
            <BrandMark size={38} />
            <View>
              <Text variant="titleMedium" style={styles.brandTitle}>Pulse Club</Text>
              <Text variant="labelSmall" style={styles.brandCaption}>Memberships</Text>
            </View>
          </View>
          <View style={styles.navActions}>
            {session ? (
              <LiquidGlassButton
                size="small"
                variant="tinted"
                onPress={() => router.push("/customer/portal")}
              >
                My account
              </LiquidGlassButton>
            ) : (
              <>
                <LiquidGlassButton
                  size="small"
                  variant="tinted"
                  onPress={() => router.push("/customer/login")}
                >
                  Sign in
                </LiquidGlassButton>
                <LiquidGlassButton
                  size="small"
                  variant="primary"
                  onPress={() => router.push("/customer/signup")}
                >
                  Join
                </LiquidGlassButton>
              </>
            )}
            <LiquidGlassIconButton
              icon={mode === "dark" ? "white-balance-sunny" : "weather-night"}
              accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} theme`}
              onPress={toggleTheme}
            />
          </View>
        </View>

        <Panel style={[styles.hero, isDesktop && styles.heroDesktop]}>
          <View style={styles.heroCopy}>
            <Text variant="labelLarge" style={styles.eyebrow}>TRAIN YOUR WAY</Text>
            <Text variant={isDesktop ? "displaySmall" : "headlineLarge"} style={styles.heroTitle}>
              Find a membership that fits your routine.
            </Text>
            <Text variant="bodyLarge" style={styles.heroSubtitle}>
              Compare plans, choose a term, and manage your membership from your phone.
            </Text>
            <View style={styles.heroActions}>
              <LiquidGlassButton
                variant="primary"
                trailingIcon="arrow-down"
                onPress={() => scrollRef.current?.scrollTo({ y: membershipsY, animated: true })}
              >
                Explore memberships
              </LiquidGlassButton>
              <Text variant="bodySmall" style={styles.heroNote}>
                Secure account verification before checkout
              </Text>
            </View>
          </View>
          <View style={styles.heroMark}>
            <MaterialCommunityIcons name="dumbbell" size={64} color={colors.primary} />
            <Text variant="titleMedium" style={styles.heroMarkLabel}>Move with purpose</Text>
          </View>
        </Panel>

        <View
          nativeID="memberships"
          onLayout={(event) => setMembershipsY(event.nativeEvent.layout.y)}
          style={styles.sectionHeader}
        >
          <View>
            <Text variant="headlineSmall" style={styles.sectionTitle}>Choose your membership</Text>
            <Text variant="bodyMedium" style={styles.sectionSubtitle}>
              Select a plan term. Auto-pay is optional when supported.
            </Text>
          </View>
          <LiquidGlassButton
            size="small"
            variant="ghost"
            onPress={() => router.push("/login")}
          >
            Gym admin
          </LiquidGlassButton>
        </View>

        {loading ? (
          <Panel style={styles.statePanel}><ActivityIndicator color={colors.primary} /></Panel>
        ) : error && !plans.length ? (
          <Panel style={styles.statePanel}>
            <Text variant="titleMedium" style={styles.errorTitle}>Memberships unavailable</Text>
            <Text variant="bodyMedium" style={styles.errorText}>{error}</Text>
            <LiquidGlassButton variant="tinted" onPress={() => void refresh()}>Try again</LiquidGlassButton>
          </Panel>
        ) : plans.length ? (
          <View style={[styles.planGrid, isDesktop && styles.planGridDesktop]}>
            {plans.map((plan) => {
              const months = selectedMonths[plan.id] ?? 1;
              const term = plan.terms.find((item) => item.durationMonths === months);
              return (
                <Panel key={plan.id} style={[styles.planCard, plan.featured && styles.featuredCard]}>
                  <View style={styles.planTop}>
                    <View style={[styles.planIcon, { backgroundColor: withAlpha(colors.primary, 0.1) }]}>
                      <MaterialCommunityIcons name="dumbbell" size={22} color={colors.primary} />
                    </View>
                    {plan.featured ? (
                      <View style={styles.featuredTag}>
                        <Text variant="labelSmall" style={styles.featuredText}>Popular choice</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text variant="headlineSmall" style={styles.planName}>{plan.name}</Text>
                  <Text variant="bodyMedium" style={styles.planDescription}>{plan.description}</Text>

                  <Text variant="labelMedium" style={styles.termLabel}>Membership term</Text>
                  <View style={styles.termOptions}>
                    {MONTH_CHOICES.map((choice) => {
                      const choiceTerm = plan.terms.find((item) => item.durationMonths === choice);
                      const selected = choice === months;
                      return (
                        <MotionSpringPress
                          key={choice}
                          onPress={() => {
                            setSelectedMonths((current) => ({ ...current, [plan.id]: choice }));
                            if (!choiceTerm?.autoRenewEnabled) {
                              setAutoRenew((current) => ({ ...current, [choiceTerm?.id ?? ""]: false }));
                            }
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`${choice} month membership`}
                        >
                          <View style={[
                            styles.termOption,
                            selected && { backgroundColor: colors.primary, borderColor: colors.primary },
                            !choiceTerm && styles.termUnavailable,
                          ]}>
                            <Text style={[
                              styles.termText,
                              selected && { color: colors.onPrimary },
                            ]}>
                              {choice} mo
                            </Text>
                          </View>
                        </MotionSpringPress>
                      );
                    })}
                  </View>

                  <View style={styles.priceBlock}>
                    {term?.pricePaise ? (
                      <>
                        <Text variant="headlineMedium" style={styles.price}>
                          {formatRupees(term.pricePaise)}
                        </Text>
                        <Text variant="bodySmall" style={styles.pricePeriod}>
                          for {months} {months === 1 ? "month" : "months"}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text variant="titleMedium" style={styles.pricePending}>Price being configured</Text>
                        <Text variant="bodySmall" style={styles.pricePeriod}>INR price not available yet</Text>
                      </>
                    )}
                  </View>

                  {term?.autoRenewEnabled && term.pricePaise ? (
                    <MotionSpringPress
                      onPress={() => setAutoRenew((current) => ({
                        ...current,
                        [term.id]: !current[term.id],
                      }))}
                      accessibilityRole="button"
                      accessibilityState={{ selected: Boolean(autoRenew[term.id]) }}
                    >
                      <View style={styles.autoPayRow}>
                        <MaterialCommunityIcons
                          name={autoRenew[term.id] ? "checkbox-marked" : "checkbox-blank-outline"}
                          size={20}
                          color={colors.primary}
                        />
                        <View style={styles.autoPayCopy}>
                          <Text variant="labelLarge" style={styles.autoPayTitle}>Enable auto-pay</Text>
                          <Text variant="bodySmall" style={styles.autoPayCaption}>
                            Authorize repeat charges every {months} {months === 1 ? "month" : "months"}. Cancel anytime.
                          </Text>
                        </View>
                      </View>
                    </MotionSpringPress>
                  ) : null}

                  <View style={styles.featureList}>
                    {plan.features.map((feature) => (
                      <View key={feature} style={styles.featureRow}>
                        <MaterialCommunityIcons name="check" size={17} color={colors.primary} />
                        <Text variant="bodyMedium" style={styles.featureText}>{feature}</Text>
                      </View>
                    ))}
                  </View>

                  <LiquidGlassButton
                    variant="primary"
                    fullWidth
                    loading={checkoutTermId === term?.id}
                    disabled={!term?.pricePaise || checkoutTermId !== null || !isSupabaseConfigured}
                    trailingIcon="arrow-right"
                    onPress={() => term && void buyPlan(term)}
                  >
                    {session ? "Continue to checkout" : "Join this plan"}
                  </LiquidGlassButton>
                </Panel>
              );
            })}
          </View>
        ) : (
          <Panel style={styles.statePanel}>
            <Text variant="titleMedium" style={styles.errorTitle}>No memberships listed</Text>
            <Text variant="bodyMedium" style={styles.errorText}>
              Please check back soon or contact the gym for membership options.
            </Text>
          </Panel>
        )}

        {error && plans.length ? <Text variant="bodySmall" style={styles.errorText}>{error}</Text> : null}
        {notice ? <Text variant="bodySmall" style={styles.noticeText}>{notice}</Text> : null}
        {pendingOrderId ? (
          <LiquidGlassButton
            variant="tinted"
            loading={checkingPayment}
            disabled={checkingPayment}
            onPress={() => void checkPaymentStatus()}
          >
            Check payment status
          </LiquidGlassButton>
        ) : null}

        <View style={styles.footer}>
          <Text variant="bodySmall" style={styles.footerText}>Already a member?</Text>
          <LiquidGlassButton variant="ghost" onPress={() => router.push("/customer/login")}>
            Sign in
          </LiquidGlassButton>
          <Text variant="bodySmall" style={styles.footerText}>New here?</Text>
          <LiquidGlassButton variant="ghost" onPress={() => router.push("/customer/signup")}>
            Create an account
          </LiquidGlassButton>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandTitle: { color: palette.onSurface, fontWeight: "700" },
  brandCaption: { color: palette.onSurfaceVariant },
  navActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  hero: { padding: 28, gap: 24, marginBottom: 32, overflow: "hidden" },
  heroDesktop: { flexDirection: "row", alignItems: "center", padding: 44 },
  heroCopy: { flex: 1, gap: 14 },
  eyebrow: { color: palette.primary, fontWeight: "700", letterSpacing: 0.8 },
  heroTitle: { color: palette.onSurface, fontWeight: "700", maxWidth: 620 },
  heroSubtitle: { color: palette.onSurfaceVariant, maxWidth: 600, lineHeight: 26 },
  heroActions: { gap: 10, alignItems: "flex-start", marginTop: 6 },
  heroNote: { color: palette.onSurfaceVariant },
  heroMark: {
    width: 220,
    height: 190,
    backgroundColor: palette.surfaceContainer,
    borderRadius: radius.large,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    alignSelf: "center",
  },
  heroMarkLabel: { color: palette.onSurface },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 18,
  },
  sectionTitle: { color: palette.onSurface, fontWeight: "700" },
  sectionSubtitle: { color: palette.onSurfaceVariant, marginTop: 4 },
  planGrid: { gap: 16 },
  planGridDesktop: { flexDirection: "row", alignItems: "stretch" },
  planCard: { flex: 1, minWidth: 0, padding: 22, gap: 16 },
  featuredCard: { borderColor: withAlpha(palette.primary, 0.45), borderWidth: 1 },
  planTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  planIcon: { width: 44, height: 44, borderRadius: radius.medium, alignItems: "center", justifyContent: "center" },
  featuredTag: { backgroundColor: palette.surfaceContainer, borderRadius: radius.small, paddingHorizontal: 10, paddingVertical: 6 },
  featuredText: { color: palette.primary, fontWeight: "600" },
  planName: { color: palette.onSurface, fontWeight: "700" },
  planDescription: { color: palette.onSurfaceVariant, minHeight: 42 },
  termLabel: { color: palette.onSurface, marginTop: 4 },
  termOptions: { flexDirection: "row", gap: 8 },
  termOption: {
    minWidth: 58,
    minHeight: 40,
    paddingHorizontal: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.outlineVariant,
    borderRadius: radius.control,
    alignItems: "center",
    justifyContent: "center",
  },
  termUnavailable: { opacity: 0.42 },
  termText: { color: palette.onSurface, fontWeight: "600" },
  priceBlock: { flexDirection: "row", alignItems: "baseline", gap: 8, minHeight: 40 },
  price: { color: palette.onSurface, fontWeight: "700" },
  pricePeriod: { color: palette.onSurfaceVariant },
  pricePending: { color: palette.onSurfaceVariant },
  autoPayRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.outlineVariant,
    paddingTop: 12,
  },
  autoPayCopy: { flex: 1 },
  autoPayTitle: { color: palette.onSurface },
  autoPayCaption: { color: palette.onSurfaceVariant, marginTop: 2 },
  featureList: { gap: 10, flex: 1, marginVertical: 4 },
  featureRow: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  featureText: { flex: 1, color: palette.onSurfaceVariant },
  statePanel: { padding: 24, gap: 12, alignItems: "center" },
  errorTitle: { color: palette.onSurface },
  errorText: { color: palette.error, marginTop: 8 },
  noticeText: { color: palette.primary, marginTop: 12 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 32,
    paddingVertical: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.outlineVariant,
  },
  footerText: { color: palette.onSurfaceVariant },
});
