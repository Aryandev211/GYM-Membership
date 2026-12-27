import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Divider, ProgressBar, Text } from "react-native-paper";
import { getPlans } from "../../src/backend";
import {
  EmptyState,
  PageHeader,
  Panel,
  SectionHeading,
  useResponsiveLayout,
} from "../../src/components";
import { MembershipPlan } from "../../src/data";
import { MotionFadeSlide, motionDuration } from "../../src/motion";
import { createCommonStyles, m3Elevation, Palette, radius, ThemeMode } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function PlansScreen() {
  const { colors, mode } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isDesktop, isTablet, isWide } = useResponsiveLayout();

  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPlans(await getPlans());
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
            <View style={[styles.summaryIcon, { backgroundColor: colors.primaryContainer }]}>
              <MaterialCommunityIcons
                name="layers-outline"
                size={22}
                color={colors.onPrimaryContainer}
              />
            </View>
            <View>
              <Text variant="headlineSmall" style={styles.summaryValue}>
                {plans.length}
              </Text>
              <Text variant="bodySmall" style={styles.summaryLabel}>
                Active tiers
              </Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryItem}>
            <View style={[styles.summaryIcon, { backgroundColor: colors.tertiaryContainer }]}>
              <MaterialCommunityIcons
                name="account-group-outline"
                size={22}
                color={colors.onTertiaryContainer}
              />
            </View>
            <View>
              <Text variant="headlineSmall" style={styles.summaryValue}>
                {totalMembers}
              </Text>
              <Text variant="bodySmall" style={styles.summaryLabel}>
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
                          <View style={styles.popularBadge}>
                            <MaterialCommunityIcons
                              name="star"
                              size={12}
                              color={colors.onPrimary}
                            />
                            <Text variant="labelSmall" style={styles.popularText}>
                              Most popular
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <Text
                        variant="titleLarge"
                        style={[styles.planName, plan.featured && styles.planNameFeatured]}
                      >
                        {plan.name}
                      </Text>
                      <Text
                        variant="bodySmall"
                        style={[
                          styles.planDescription,
                          plan.featured && styles.planDescriptionFeatured,
                        ]}
                      >
                        {plan.description}
                      </Text>

                      <View style={styles.priceRow}>
                        <Text
                          variant="headlineLarge"
                          style={[styles.price, plan.featured && styles.priceFeatured]}
                        >
                          {plan.price}
                        </Text>
                        <Text
                          variant="bodyMedium"
                          style={[styles.period, plan.featured && styles.periodFeatured]}
                        >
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
                          color={plan.featured ? colors.primary : colors.secondary}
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
                              color={plan.featured ? colors.primary : colors.tertiary}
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

const createStyles = (palette: Palette, mode: ThemeMode) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.background,
    },
    summary: {
      flexDirection: "row",
      alignItems: "center",
      padding: 20,
      gap: 16,
    },
    summaryItem: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    summaryIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryValue: {
      color: palette.onSurface,
      fontVariant: ["tabular-nums"],
    },
    summaryLabel: {
      color: palette.onSurfaceVariant,
    },
    summaryDivider: {
      width: 1,
      height: 40,
      backgroundColor: palette.outlineVariant,
    },
    statePanel: {
      paddingVertical: 32,
      alignItems: "center",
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
      borderColor: palette.primary,
      borderWidth: 1.5,
      ...m3Elevation(mode, 2),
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
      backgroundColor: palette.surfaceContainerLow,
      gap: 8,
    },
    planHeaderFeatured: {
      backgroundColor: palette.primaryContainer,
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
      borderRadius: 12,
      backgroundColor: palette.surfaceContainerLowest,
      alignItems: "center",
      justifyContent: "center",
    },
    planIconFeatured: {
      backgroundColor: palette.primary,
    },
    popularBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: palette.primary,
    },
    popularText: {
      color: palette.onPrimary,
    },
    planName: {
      color: palette.onSurface,
    },
    planNameFeatured: {
      color: palette.onPrimaryContainer,
    },
    planDescription: {
      color: palette.onSurfaceVariant,
      lineHeight: 18,
    },
    planDescriptionFeatured: {
      color: palette.onPrimaryContainer,
      opacity: 0.85,
    },
    priceRow: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 6,
      marginTop: 8,
    },
    price: {
      color: palette.onSurface,
      fontVariant: ["tabular-nums"],
    },
    priceFeatured: {
      color: palette.onPrimaryContainer,
    },
    period: {
      color: palette.onSurfaceVariant,
    },
    periodFeatured: {
      color: palette.onPrimaryContainer,
      opacity: 0.85,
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
      fontVariant: ["tabular-nums"],
    },
    enrollmentBar: {
      height: 6,
      borderRadius: 3,
      backgroundColor: palette.surfaceContainerHighest,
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
