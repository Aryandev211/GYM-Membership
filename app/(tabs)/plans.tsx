import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Divider, ProgressBar, Text, TextInput } from "react-native-paper";
import {
  CustomerPlan,
  getCustomerPlans,
  getPlans,
  updatePlanTermPrice,
} from "../../src/backend";
import {
  EmptyState,
  PageHeader,
  Panel,
  SectionHeading,
  useResponsiveLayout,
} from "../../src/components";
import { LiquidGlassButton } from "../../src/liquid-glass";
import { MembershipPlan } from "../../src/data";
import { MotionFadeSlide, motionDuration } from "../../src/motion";
import { createCommonStyles, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function PlansScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isDesktop, isTablet, isWide } = useResponsiveLayout();

  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [customerPlans, setCustomerPlans] = useState<CustomerPlan[]>([]);
  const [termPrices, setTermPrices] = useState<Record<string, string>>({});
  const [savingTermId, setSavingTermId] = useState<string | null>(null);
  const [termNotice, setTermNotice] = useState<string | null>(null);
  const [termError, setTermError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const inputTheme = useMemo(
    () => ({ colors: { background: colors.surfaceContainerLowest } }),
    [colors.surfaceContainerLowest],
  );

  const refresh = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true);
    setError(null);
    try {
      const [nextPlans, nextCustomerPlans] = await Promise.all([
        getPlans(),
        getCustomerPlans(),
      ]);
      setPlans(nextPlans);
      setCustomerPlans(nextCustomerPlans);
      setTermPrices(Object.fromEntries(
        nextCustomerPlans.flatMap((plan) =>
          plan.terms.map((term) => [
            term.id,
            term.pricePaise === null ? "" : (term.pricePaise / 100).toFixed(2),
          ]),
        ),
      ));
      hasLoadedRef.current = true;
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load plans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const totalMembers = plans.reduce((total, plan) => total + plan.members, 0);

  const saveTermPrice = async (termId: string) => {
    setTermError(null);
    setTermNotice(null);
    const rawPrice = termPrices[termId]?.trim() ?? "";
    const priceRupees = rawPrice ? Number(rawPrice) : null;
    if (priceRupees !== null && (!Number.isFinite(priceRupees) || priceRupees <= 0)) {
      setTermError("Enter a valid INR amount or leave the field blank to disable checkout.");
      return;
    }

    setSavingTermId(termId);
    try {
      await updatePlanTermPrice({ planTermId: termId, priceRupees });
      setTermNotice("Customer price saved.");
    } catch (saveError) {
      setTermError(saveError instanceof Error ? saveError.message : "Could not save the customer price.");
    } finally {
      setSavingTermId(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[commonStyles.page, isWide && commonStyles.pageWide]}
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          eyebrow="Membership options"
          title="Plans"
          subtitle="Active tiers, pricing, and live member enrollment."
        />

        {/* Hero Summary */}
        <MotionFadeSlide delay={40} duration={motionDuration.medium2} offset={10}>
          <Panel style={styles.summary}>
            <View style={styles.summaryItem}>
              <View
                style={[
                  styles.summaryIcon,
                  {
                    backgroundColor: withAlpha(colors.primary, 0.22),
                    borderColor: withAlpha(colors.primary, 0.28),
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="layers-outline"
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="headlineSmall" style={styles.summaryValue} numberOfLines={1}>
                  {plans.length}
                </Text>
                <Text variant="bodySmall" style={styles.summaryLabel} numberOfLines={1}>
                  Active tiers
                </Text>
              </View>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryItem}>
              <View
                style={[
                  styles.summaryIcon,
                  {
                    backgroundColor: withAlpha(colors.primary, 0.22),
                    borderColor: withAlpha(colors.primary, 0.28),
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="account-group-outline"
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="headlineSmall" style={styles.summaryValue} numberOfLines={1}>
                  {totalMembers}
                </Text>
                <Text variant="bodySmall" style={styles.summaryLabel} numberOfLines={1}>
                  Enrolled members
                </Text>
              </View>
            </View>
          </Panel>
        </MotionFadeSlide>

        <View style={commonStyles.section}>
          <SectionHeading title="Available tiers" />

          {loading ? (
            <Panel style={styles.statePanel}>
              <ActivityIndicator color={colors.primary} size="large" />
            </Panel>
          ) : error ? (
            <Panel style={styles.statePanel}>
              <EmptyState
                icon="cloud-off-outline"
                title="Could not load plans"
                description={error}
                actionLabel="Retry"
                onAction={() => void refresh()}
                tone="error"
              />
            </Panel>
          ) : !plans.length ? (
            <Panel style={styles.statePanel}>
              <EmptyState
                icon="layers-off-outline"
                title="No active plans"
                description="Create or activate membership plans in Supabase to display them here."
              />
            </Panel>
          ) : (
            <MotionFadeSlide delay={100} duration={motionDuration.medium3} offset={12}>
              <View style={[styles.planGrid, isWide && styles.planGridWide]}>
                {plans.map((plan) => {
                  const ratio = totalMembers ? plan.members / totalMembers : 0;
                  const percent = Math.round(ratio * 100);
                  return (
                    <Panel
                      key={plan.id}
                      style={[
                        styles.planCard,
                        plan.featured && styles.planCardFeatured,
                        isDesktop && styles.planCardDesktop,
                        isTablet && styles.planCardTablet,
                      ]}
                    >
                      <View
                        style={[
                          styles.planHeader,
                          plan.featured && styles.planHeaderFeatured,
                        ]}
                      >
                        <View style={styles.planHeaderTop}>
                          <View
                            style={[
                              styles.planIcon,
                              plan.featured && styles.planIconFeatured,
                            ]}
                          >
                            <MaterialCommunityIcons
                              name={plan.icon}
                              size={22}
                              color={plan.featured ? colors.onPrimary : colors.primary}
                            />
                          </View>
                          {plan.featured ? (
                            <View style={styles.featuredBadge}>
                              <Text variant="labelSmall" style={styles.popularText}>
                                Most popular
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <Text variant="titleLarge" style={styles.planName}>
                          {plan.name}
                        </Text>
                        <Text variant="bodySmall" style={styles.planDescription}>
                          {plan.description}
                        </Text>

                        <View style={styles.priceRow}>
                          <Text variant="headlineLarge" style={styles.price}>
                            {plan.price}
                          </Text>
                          <Text variant="bodyMedium" style={styles.period}>
                            {plan.period}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.planBody}>
                        <View style={styles.enrollmentBox}>
                          <View style={styles.enrollmentTop}>
                            <Text variant="labelMedium" style={styles.enrollmentLabel}>
                              Enrolled members
                            </Text>
                            <Text variant="labelMedium" style={styles.enrollmentCount}>
                              {plan.members} ({percent}%)
                            </Text>
                          </View>
                          <ProgressBar
                            progress={ratio}
                            color={colors.primary}
                            style={styles.enrollmentBar}
                          />
                        </View>

                        <Divider style={styles.featureDivider} />

                        <View style={styles.featureList}>
                          {plan.features.map((feature) => (
                            <View key={feature} style={styles.featureRow}>
                              <MaterialCommunityIcons
                                name="check-circle"
                                size={18}
                                color={plan.featured ? colors.primary : colors.success}
                              />
                              <Text variant="bodyMedium" style={styles.featureText}>
                                {feature}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </Panel>
                  );
                })}
              </View>
            </MotionFadeSlide>
          )}
        </View>

        <View style={commonStyles.section}>
          <SectionHeading title="Customer checkout prices" />
          <Text variant="bodySmall" style={styles.planDescription}>
            Set INR prices for the 1, 3, 6, and 12-month terms. Blank prices keep checkout disabled.
          </Text>
          {customerPlans.map((plan) => (
            <Panel key={plan.id} style={styles.termEditorPanel}>
              <Text variant="titleMedium" style={styles.planName}>{plan.name}</Text>
              <View style={styles.termPriceGrid}>
                {plan.terms.map((term) => (
                  <View key={term.id} style={styles.termPriceCell}>
                    <TextInput
                      label={`${term.durationMonths} ${term.durationMonths === 1 ? "month" : "months"} (₹)`}
                      value={termPrices[term.id] ?? ""}
                      onChangeText={(value) => setTermPrices((current) => ({ ...current, [term.id]: value }))}
                      mode="outlined"
                      theme={inputTheme}
                      keyboardType="decimal-pad"
                      style={styles.termPriceInput}
                      outlineStyle={styles.termPriceOutline}
                    />
                    <LiquidGlassButton
                      size="small"
                      variant="tinted"
                      loading={savingTermId === term.id}
                      disabled={savingTermId !== null}
                      onPress={() => void saveTermPrice(term.id)}
                    >
                      Save
                    </LiquidGlassButton>
                  </View>
                ))}
              </View>
            </Panel>
          ))}
          {termError ? <Text variant="bodySmall" style={{ color: colors.error }}>{termError}</Text> : null}
          {termNotice ? <Text variant="bodySmall" style={{ color: colors.success }}>{termNotice}</Text> : null}
        </View>

        <View style={styles.footnote}>
          <MaterialCommunityIcons
            name="information-outline"
            size={16}
            color={colors.onSurfaceVariant}
          />
          <Text variant="bodySmall" style={styles.footnoteText}>
            Membership plans and enrollment counts are managed in your Supabase database.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "transparent",
    },
    summary: {
      flexDirection: "row",
      alignItems: "center",
      padding: 20,
      gap: 16,
    },
    summaryItem: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    summaryIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryValue: {
      color: palette.onSurface,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    summaryLabel: {
      color: palette.onSurfaceVariant,
    },
    summaryDivider: {
      width: StyleSheet.hairlineWidth,
      height: 40,
      backgroundColor: palette.outlineVariant,
    },
    statePanel: {
      paddingVertical: 32,
      alignItems: "center",
    },
    termEditorPanel: {
      padding: 18,
      gap: 16,
    },
    termPriceGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    termPriceCell: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      width: "48%",
      minWidth: 250,
    },
    termPriceInput: {
      flex: 1,
      backgroundColor: palette.surfaceContainerLowest,
    },
    termPriceOutline: {
      borderRadius: radius.control,
    },
    planGrid: {
      gap: 16,
    },
    planGridWide: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "stretch",
    },
    planCard: {
      padding: 0,
      borderRadius: radius.card,
    },
    planCardFeatured: {
      borderColor: withAlpha(palette.primary, 0.55),
      borderWidth: 1,
    },
    planCardDesktop: {
      flex: 1,
      minWidth: 260,
    },
    planCardTablet: {
      width: "48%",
      flexGrow: 1,
    },
    planHeader: {
      padding: 20,
      backgroundColor: withAlpha(palette.onSurface, 0.04),
      gap: 8,
    },
    planHeaderFeatured: {
      backgroundColor: withAlpha(palette.primary, 0.09),
    },
    planHeaderTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    planIcon: {
      width: 44,
      height: 44,
      borderRadius: 13,
      backgroundColor: withAlpha(palette.primary, 0.2),
      alignItems: "center",
      justifyContent: "center",
    },
    planIconFeatured: {
      backgroundColor: palette.primary,
    },
    featuredBadge: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      backgroundColor: palette.surfaceContainer,
      borderRadius: radius.small,
    },
    popularText: {
      color: palette.primary,
      fontWeight: "500",
    },
    planName: {
      color: palette.onSurface,
      fontWeight: "600",
    },
    planDescription: {
      color: palette.onSurfaceVariant,
      lineHeight: 18,
    },
    priceRow: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 6,
      marginTop: 8,
    },
    price: {
      color: palette.onSurface,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    period: {
      color: palette.onSurfaceVariant,
    },
    planBody: {
      padding: 20,
      gap: 16,
      flex: 1,
    },
    enrollmentBox: {
      gap: 8,
    },
    enrollmentTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    enrollmentLabel: {
      color: palette.onSurfaceVariant,
    },
    enrollmentCount: {
      color: palette.onSurface,
      fontWeight: "600",
      fontVariant: ["tabular-nums"],
    },
    enrollmentBar: {
      height: 6,
      borderRadius: 3,
      backgroundColor: withAlpha(palette.onSurface, 0.12),
    },
    featureDivider: {
      backgroundColor: palette.outlineVariant,
    },
    featureList: {
      gap: 12,
    },
    featureRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    featureText: {
      flex: 1,
      color: palette.onSurface,
    },
    footnote: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 4,
    },
    footnoteText: {
      color: palette.onSurfaceVariant,
      flex: 1,
    },
  });
