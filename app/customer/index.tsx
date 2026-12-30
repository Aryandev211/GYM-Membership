import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, AppState, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "react-native-paper";
import {
  createMembershipCheckout,
  CustomerPlan,
  CustomerPlanTerm,
  getCustomerPlans,
  getMembershipOrderStatus,
} from "../../src/backend";
import {
  AppleBentoCard,
  AppleChevronLink,
  AppleFooter,
  AppleGlobalNav,
  AppleSegmentedControl,
} from "../../src/apple-ui";
import { Panel, useResponsiveLayout } from "../../src/components";
import { HairlineFigure, HairlineFigureKind } from "../../src/hairline";
import { LiquidGlassButton } from "../../src/liquid-glass";
import { AppleScrollReveal, motionDuration, MotionFadeSlide, MotionSpringPress } from "../../src/motion";
import { CustomerPlansSkeleton } from "../../src/skeleton";
import { hapticSuccess } from "../../src/haptics";
import { isSupabaseConfigured } from "../../src/supabase";
import { CurvedSheetTop, WaveRibbonBackground } from "../../src/pulse-wave";
import { fontFamilies, glassElevation, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";
import { useAuth } from "../../src/auth";

const MONTH_CHOICES = [1, 3, 6, 12] as const;

type ShowcaseTab = "floor" | "terms" | "community";

const SHOWCASE_TABS: { value: ShowcaseTab; label: string }[] = [
  { value: "floor", label: "Training Floor" },
  { value: "terms", label: "Flexible Terms" },
  { value: "community", label: "Member Feed" },
];

const SHOWCASE_CONTENT: Record<
  ShowcaseTab,
  {
    eyebrow: string;
    headline: string;
    copy: string;
    figure: HairlineFigureKind;
    metrics: { label: string; value: string }[];
  }
> = {
  floor: {
    eyebrow: "Pulse Club Access",
    headline: "Built for daily training.",
    copy: "Full strength and conditioning access, synced membership records, and instant check-in across every tier.",
    figure: "barbell",
    metrics: [
      { label: "Durations", value: "1–12 Months" },
      { label: "Billing", value: "INR Direct" },
      { label: "Access", value: "Instant" },
    ],
  },
  terms: {
    eyebrow: "Razorpay Checkout",
    headline: "Commitment on your terms.",
    copy: "Compare 1-, 3-, 6-, and 12-month plans upfront. Enable recurring auto-pay only if you want it, and turn it off anytime.",
    figure: "billing",
    metrics: [
      { label: "Auto-pay", value: "Optional" },
      { label: "Cancel", value: "Cycle End" },
      { label: "Currency", value: "₹ INR" },
    ],
  },
  community: {
    eyebrow: "Verified Members",
    headline: "Progress shared together.",
    copy: "Verified active members can post workout photos and clips, react to sessions, and stay connected between visits.",
    figure: "pulse",
    metrics: [
      { label: "Media", value: "Photo & Video" },
      { label: "Access", value: "Active Only" },
      { label: "Sync", value: "Live Portal" },
    ],
  },
};

function formatRupees(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export default function CustomerPlansScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { isDesktop, isWide } = useResponsiveLayout();
  const { session } = useAuth();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  const [plans, setPlans] = useState<CustomerPlan[]>([]);
  const [globalMonths, setGlobalMonths] = useState<number>(1);
  const [selectedMonths, setSelectedMonths] = useState<Record<string, number>>({});
  const [autoRenew, setAutoRenew] = useState<Record<string, boolean>>({});
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>("floor");
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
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
    if (!hasLoadedRef.current) setLoading(true);
    try {
      const nextPlans = await getCustomerPlans();
      setPlans(nextPlans);
      hasLoadedRef.current = true;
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
          hapticSuccess();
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

  const applyGlobalDuration = (months: number) => {
    setGlobalMonths(months);
    const updated: Record<string, number> = {};
    plans.forEach((plan) => {
      updated[plan.id] = months;
    });
    setSelectedMonths(updated);
  };

  const heroParallaxY = scrollY.interpolate({
    inputRange: [0, 420],
    outputRange: [0, -18],
    extrapolate: "clamp",
  });

  const activeShowcase = SHOWCASE_CONTENT[showcaseTab];

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      <ScrollView
        ref={scrollRef}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        showsVerticalScrollIndicator={false}
      >
        <AppleGlobalNav />

        {/* Layered Indigo-Violet Wave Hero Section */}
        <View style={styles.heroBand}>
          <WaveRibbonBackground />
          <View style={[styles.container, isWide && styles.containerWide, styles.heroContainer]}>
            <MotionFadeSlide delay={40} duration={motionDuration.long1} offset={18}>
              <View style={styles.heroHeader}>
                <Text style={styles.heroEyebrow}>Pulse Club</Text>
                <Text style={[styles.heroHeadline, isDesktop && styles.heroHeadlineDesktop]}>
                  Strength.{"\n"}On your schedule.
                </Text>
                <Text style={[styles.heroSubhead, isDesktop && styles.heroSubheadDesktop]}>
                  Pick a tier, choose a 1- to 12-month term in INR, and manage every renewal from your member portal.
                </Text>

                <View style={styles.heroCtaRow}>
                  <LiquidGlassButton
                    variant="primary"
                    size="large"
                    onPress={() => scrollRef.current?.scrollTo({ y: membershipsY, animated: true })}
                  >
                    Explore plans
                  </LiquidGlassButton>
                  <LiquidGlassButton
                    variant="glass"
                    size="large"
                    onPress={() => router.push(session ? "/customer/portal" : "/customer/signup")}
                  >
                    {session ? "My account" : "Join now"}
                  </LiquidGlassButton>
                </View>

                {!session ? (
                  <View style={styles.heroLinkWrap}>
                    <AppleChevronLink
                      label="Already a member? Sign in"
                      size="medium"
                      color="#FFFFFF"
                      onPress={() => router.push("/customer/login")}
                    />
                  </View>
                ) : null}
              </View>
            </MotionFadeSlide>

            {/* Interactive Showcase Stage */}
            <Animated.View style={{ transform: [{ translateY: heroParallaxY }] }}>
              <MotionFadeSlide delay={160} duration={motionDuration.long2} offset={24}>
                <View style={styles.stageCard}>
                  <LinearGradient
                    pointerEvents="none"
                    colors={["rgba(82, 86, 245, 0.05)", "rgba(210, 127, 250, 0.02)"]}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 0.8, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <AppleSegmentedControl
                    options={SHOWCASE_TABS}
                    value={showcaseTab}
                    onChange={setShowcaseTab}
                    compact={!isWide}
                  />

                  <MotionFadeSlide
                    key={showcaseTab}
                    delay={0}
                    duration={motionDuration.medium2}
                    offset={10}
                  >
                    <View style={[styles.stageBody, isDesktop && styles.stageBodyDesktop]}>
                      <View style={styles.stageCopyCol}>
                        <Text style={styles.stageEyebrow}>{activeShowcase.eyebrow}</Text>
                        <Text style={styles.stageHeadline}>{activeShowcase.headline}</Text>
                        <Text style={styles.stageDescription}>{activeShowcase.copy}</Text>
                        <View style={styles.stageMetricsRow}>
                          {activeShowcase.metrics.map((metric) => (
                            <View key={metric.label} style={styles.stageMetricCell}>
                              <Text style={styles.stageMetricValue}>{metric.value}</Text>
                              <Text style={styles.stageMetricLabel}>{metric.label}</Text>
                            </View>
                          ))}
                        </View>
                      </View>

                      <View style={styles.stageFigureCol}>
                        <HairlineFigure
                          kind={activeShowcase.figure}
                          plateColor={colors.surfaceContainerLow}
                          height={isDesktop ? 230 : 180}
                        />
                      </View>
                    </View>
                  </MotionFadeSlide>
                </View>
              </MotionFadeSlide>
            </Animated.View>
          </View>
          <View style={styles.heroWaveLip} pointerEvents="none">
            <CurvedSheetTop fill={colors.background} height={42} />
          </View>
        </View>

        {/* Apple Bento Feature Grid */}
        <View style={[styles.container, isWide && styles.containerWide, styles.bentoSection]}>
          <AppleScrollReveal offset={24}>
            <View style={styles.centeredSectionIntro}>
              <Text style={[styles.sectionHeadline, isDesktop && styles.sectionHeadlineDesktop]}>
                Get to know Pulse Club.
              </Text>
              <Text style={styles.sectionSubcopy}>
                Designed around transparent pricing, verified access, and zero friction.
              </Text>
            </View>
          </AppleScrollReveal>

          <AppleScrollReveal delay={80} offset={28}>
            <View style={[styles.bentoRow, isDesktop && styles.bentoRowDesktop]}>
              <AppleBentoCard style={isDesktop ? styles.bentoSpanWide : undefined}>
                <LinearGradient
                  pointerEvents="none"
                  colors={["rgba(82, 86, 245, 0.08)", "rgba(210, 127, 250, 0)"]}
                  start={{ x: 0.9, y: 0.1 }}
                  end={{ x: 0.2, y: 0.9 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={[styles.bentoSplit, isDesktop && styles.bentoSplitDesktop]}>
                  <View style={styles.bentoSplitCopy}>
                    <Text style={styles.bentoEyebrow}>Transparent Pricing</Text>
                    <Text style={styles.bentoTitle}>Four terms. Upfront INR.</Text>
                    <Text style={styles.bentoBody}>
                      Switch between 1-, 3-, 6-, and 12-month durations to compare exact totals before you sign in or pay.
                    </Text>
                  </View>
                  <View style={styles.bentoSplitVisual}>
                    <HairlineFigure kind="billing" plateColor={colors.surfaceContainerHigh} height={160} />
                  </View>
                </View>
              </AppleBentoCard>

              <AppleBentoCard style={isDesktop ? styles.bentoSpanNarrow : undefined}>
                <Text style={styles.bentoEyebrow}>Razorpay Billing</Text>
                <Text style={styles.bentoTitle}>Auto-pay when you want it.</Text>
                <Text style={styles.bentoBody}>
                  Opt into recurring charges only when supported, and schedule cycle-end cancellation in one tap.
                </Text>
              </AppleBentoCard>
            </View>
          </AppleScrollReveal>

          <AppleScrollReveal delay={140} offset={28}>
            <View style={[styles.bentoRow, isDesktop && styles.bentoRowDesktop]}>
              <AppleBentoCard style={isDesktop ? styles.bentoSpanNarrow : undefined}>
                <HairlineFigure kind="shield" plateColor={colors.surfaceContainerHigh} height={130} />
                <Text style={styles.bentoEyebrow}>Verified Accounts</Text>
                <Text style={styles.bentoTitle}>Trusted club access.</Text>
                <Text style={styles.bentoBody}>
                  Email and phone verification keeps every member profile and community thread secure.
                </Text>
              </AppleBentoCard>

              <AppleBentoCard style={isDesktop ? styles.bentoSpanWide : undefined}>
                <View style={[styles.bentoSplit, isDesktop && styles.bentoSplitDesktop]}>
                  <View style={styles.bentoSplitCopy}>
                    <Text style={styles.bentoEyebrow}>Member Space</Text>
                    <Text style={styles.bentoTitle}>A workout feed built for active members.</Text>
                    <Text style={styles.bentoBody}>
                      Share training clips and progress photos, react to milestones, and connect inside the member app.
                    </Text>
                    <View style={styles.bentoAction}>
                      <AppleChevronLink
                        label={session ? "Open workouts" : "Explore member portal"}
                        size="small"
                        onPress={() => router.push(session ? "/customer/community" : "/customer/portal")}
                      />
                    </View>
                  </View>
                  <View style={styles.bentoSplitVisual}>
                    <HairlineFigure kind="pulse" plateColor={colors.surfaceContainerHigh} height={160} />
                  </View>
                </View>
              </AppleBentoCard>
            </View>
          </AppleScrollReveal>
        </View>

        {/* Apple Membership Comparison Section */}
        <View
          nativeID="memberships"
          onLayout={(event) => setMembershipsY(event.nativeEvent.layout.y)}
          style={[styles.container, isWide && styles.containerWide, styles.plansSection]}
        >
          <AppleScrollReveal offset={24}>
            <View style={styles.centeredSectionIntro}>
              <Text style={[styles.sectionHeadline, isDesktop && styles.sectionHeadlineDesktop]}>
                Which plan is right for you?
              </Text>
              <Text style={styles.sectionSubcopy}>
                Choose a duration to compare memberships across tiers.
              </Text>
              <View style={styles.globalTermWrap}>
                <AppleSegmentedControl
                  options={MONTH_CHOICES.map((m) => ({
                    value: m,
                    label: `${m} ${m === 1 ? "Month" : "Months"}`,
                  }))}
                  value={globalMonths}
                  onChange={applyGlobalDuration}
                  compact={!isWide}
                />
              </View>
            </View>
          </AppleScrollReveal>

          {loading ? (
            <CustomerPlansSkeleton isDesktop={isDesktop} />
          ) : error && !plans.length ? (
            <Panel style={styles.statePanel}>
              <Text variant="titleMedium" style={styles.errorTitle}>Memberships unavailable</Text>
              <Text variant="bodyMedium" style={styles.errorText}>{error}</Text>
              <LiquidGlassButton variant="tinted" onPress={() => void refresh()}>Try again</LiquidGlassButton>
            </Panel>
          ) : plans.length ? (
            <View style={[styles.planGrid, isDesktop && styles.planGridDesktop]}>
              {plans.map((plan, index) => {
                const months = selectedMonths[plan.id] ?? globalMonths;
                const term = plan.terms.find((item) => item.durationMonths === months);
                return (
                  <AppleScrollReveal
                    key={plan.id}
                    delay={index * 90}
                    offset={24}
                    style={isDesktop ? styles.planRevealDesktop : undefined}
                  >
                    <AppleBentoCard
                      style={[
                        styles.planCard,
                        plan.featured && styles.featuredCard,
                      ]}
                    >
                      <View style={styles.planTop}>
                        <Text style={styles.planName}>{plan.name}</Text>
                        {plan.featured ? (
                          <View style={styles.featuredTag}>
                            <Text style={styles.featuredText}>Popular</Text>
                          </View>
                        ) : null}
                      </View>

                      <Text style={styles.planDescription}>{plan.description}</Text>

                      <View style={styles.planTermPicker}>
                        <AppleSegmentedControl
                          compact
                          options={MONTH_CHOICES.map((choice) => ({
                            value: choice,
                            label: `${choice} mo`,
                            disabled: !plan.terms.some((item) => item.durationMonths === choice),
                          }))}
                          value={months}
                          onChange={(choice) => {
                            const choiceTerm = plan.terms.find((item) => item.durationMonths === choice);
                            setSelectedMonths((current) => ({ ...current, [plan.id]: choice }));
                            if (!choiceTerm?.autoRenewEnabled) {
                              setAutoRenew((current) => ({ ...current, [choiceTerm?.id ?? ""]: false }));
                            }
                          }}
                        />
                      </View>

                      <View style={styles.priceBlock}>
                        {term?.pricePaise ? (
                          <>
                            <Text style={styles.price}>{formatRupees(term.pricePaise)}</Text>
                            <Text style={styles.pricePeriod}>
                              for {months} {months === 1 ? "month" : "months"}
                            </Text>
                          </>
                        ) : (
                          <>
                            <Text style={styles.pricePending}>Price being configured</Text>
                            <Text style={styles.pricePeriod}>INR price unavailable yet</Text>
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
                              color={colors.onPrimaryContainer}
                            />
                            <View style={styles.autoPayCopy}>
                              <Text style={styles.autoPayTitle}>Enable auto-pay</Text>
                              <Text style={styles.autoPayCaption}>
                                Repeat charge every {months} {months === 1 ? "month" : "months"}. Cancel anytime.
                              </Text>
                            </View>
                          </View>
                        </MotionSpringPress>
                      ) : null}

                      <View style={styles.planDivider} />

                      <View style={styles.featureList}>
                        {plan.features.map((feature) => (
                          <View key={feature} style={styles.featureRow}>
                            <MaterialCommunityIcons name="check" size={16} color={colors.onPrimaryContainer} />
                            <Text style={styles.featureText}>{feature}</Text>
                          </View>
                        ))}
                      </View>

                      <View style={styles.planActions}>
                        <LiquidGlassButton
                          variant="primary"
                          fullWidth
                          loading={checkoutTermId === term?.id}
                          disabled={!term?.pricePaise || checkoutTermId !== null || !isSupabaseConfigured}
                          onPress={() => term && void buyPlan(term)}
                        >
                          {session ? "Continue to checkout" : "Join this plan"}
                        </LiquidGlassButton>
                      </View>
                    </AppleBentoCard>
                  </AppleScrollReveal>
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

          {error && plans.length ? <Text style={styles.errorText}>{error}</Text> : null}
          {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}
          {pendingOrderId ? (
            <View style={styles.pendingCheckWrap}>
              <LiquidGlassButton
                variant="tinted"
                loading={checkingPayment}
                disabled={checkingPayment}
                onPress={() => void checkPaymentStatus()}
              >
                Check payment status
              </LiquidGlassButton>
            </View>
          ) : null}
        </View>

        <AppleFooter />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  container: {
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
    paddingHorizontal: 20,
  },
  containerWide: {
    paddingHorizontal: 32,
  },
  heroBand: {
    backgroundColor: "#1B1E6B",
    paddingTop: 56,
    paddingBottom: 74,
    position: "relative",
    overflow: "hidden",
  },
  heroWaveLip: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  },
  heroContainer: {
    gap: 44,
    zIndex: 3,
  },
  heroHeader: {
    alignItems: "center",
    gap: 14,
  },
  heroEyebrow: {
    color: "rgba(255, 255, 255, 0.9)",
    fontFamily: fontFamilies.medium,
    fontWeight: "600",
    fontSize: 15,
    letterSpacing: -0.1,
  },
  heroHeadline: {
    color: "#FFFFFF",
    fontFamily: fontFamilies.bold,
    fontWeight: "700",
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.1,
    textAlign: "center",
    maxWidth: 760,
  },
  heroHeadlineDesktop: {
    fontSize: 64,
    lineHeight: 68,
    letterSpacing: -1.8,
  },
  heroSubhead: {
    color: "rgba(255, 255, 255, 0.85)",
    fontFamily: fontFamilies.regular,
    fontSize: 17,
    lineHeight: 25,
    textAlign: "center",
    maxWidth: 620,
  },
  heroSubheadDesktop: {
    fontSize: 21,
    lineHeight: 29,
  },
  heroCtaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
    marginTop: 10,
  },
  heroLinkWrap: {
    marginTop: 2,
  },
  stageCard: {
    backgroundColor: palette.surface,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: "rgba(20, 22, 46, 0.08)",
    padding: 24,
    gap: 24,
    overflow: "hidden",
    ...(glassElevation("light", 3) as Record<string, unknown>),
  },
  stageBody: {
    gap: 24,
  },
  stageBodyDesktop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  stageCopyCol: {
    flex: 1.2,
    gap: 10,
  },
  stageFigureCol: {
    flex: 0.95,
    alignItems: "center",
    justifyContent: "center",
  },
  stageEyebrow: {
    color: palette.onPrimaryContainer,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    fontWeight: "600",
  },
  stageHeadline: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    fontWeight: "700",
  },
  stageDescription: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 480,
  },
  stageMetricsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  stageMetricCell: {
    minWidth: 112,
    backgroundColor: palette.surfaceContainer,
    borderRadius: radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(20, 22, 46, 0.08)",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
  },
  stageMetricValue: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  stageMetricLabel: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  bentoSection: {
    paddingTop: 28,
    paddingBottom: 32,
    gap: 18,
  },
  centeredSectionIntro: {
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  sectionHeadline: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.8,
    fontWeight: "700",
    textAlign: "center",
  },
  sectionHeadlineDesktop: {
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.1,
  },
  sectionSubcopy: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 17,
    lineHeight: 24,
    textAlign: "center",
    maxWidth: 560,
  },
  bentoRow: {
    gap: 16,
  },
  bentoRowDesktop: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  bentoSpanWide: {
    flex: 1.35,
    minHeight: 210,
    justifyContent: "center",
    gap: 10,
  },
  bentoSpanNarrow: {
    flex: 1,
    minHeight: 210,
    justifyContent: "center",
    gap: 10,
  },
  bentoEyebrow: {
    color: palette.onPrimaryContainer,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    fontWeight: "600",
  },
  bentoTitle: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.5,
    fontWeight: "700",
  },
  bentoBody: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  bentoSplit: {
    gap: 16,
  },
  bentoSplitDesktop: {
    flexDirection: "row",
    alignItems: "center",
  },
  bentoSplitCopy: {
    flex: 1.2,
    gap: 10,
  },
  bentoSplitVisual: {
    flex: 0.85,
    alignItems: "center",
    justifyContent: "center",
  },
  bentoAction: {
    marginTop: 4,
    alignItems: "flex-start",
  },
  plansSection: {
    paddingTop: 32,
    paddingBottom: 56,
    gap: 24,
  },
  globalTermWrap: {
    marginTop: 10,
    width: "100%",
    maxWidth: 440,
  },
  planGrid: {
    gap: 16,
  },
  planGridDesktop: {
    flexDirection: "row",
    alignItems: "stretch",
    flexWrap: "wrap",
  },
  planRevealDesktop: {
    flex: 1,
    minWidth: 280,
  },
  planCard: {
    flex: 1,
    padding: 26,
    gap: 14,
  },
  featuredCard: {
    borderColor: withAlpha(palette.onPrimaryContainer, 0.55),
    borderWidth: 1,
  },
  planTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  featuredTag: {
    backgroundColor: withAlpha(palette.onPrimaryContainer, 0.16),
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  featuredText: {
    color: palette.onPrimaryContainer,
    fontFamily: fontFamilies.medium,
    fontSize: 11,
    fontWeight: "600",
  },
  planName: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
    flex: 1,
  },
  planDescription: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  planTermPicker: {
    marginTop: 2,
  },
  priceBlock: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    minHeight: 40,
    paddingTop: 4,
  },
  price: {
    color: palette.onSurface,
    fontFamily: fontFamilies.bold,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.7,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  pricePeriod: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  pricePending: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.medium,
    fontSize: 16,
  },
  autoPayRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.outlineVariant,
    paddingTop: 12,
  },
  autoPayCopy: { flex: 1 },
  autoPayTitle: {
    color: palette.onSurface,
    fontFamily: fontFamilies.medium,
    fontSize: 14,
  },
  autoPayCaption: {
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 2,
  },
  planDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: palette.outlineVariant,
  },
  featureList: { gap: 10, flex: 1 },
  featureRow: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  featureText: {
    flex: 1,
    color: palette.onSurfaceVariant,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  planActions: {
    marginTop: 6,
  },
  statePanel: { padding: 28, gap: 12, alignItems: "center" },
  errorTitle: { color: palette.onSurface, fontFamily: fontFamilies.medium },
  errorText: { color: palette.error, fontSize: 13 },
  noticeText: { color: palette.onPrimaryContainer, fontSize: 13, textAlign: "center" },
  pendingCheckWrap: { alignItems: "center" },
});
