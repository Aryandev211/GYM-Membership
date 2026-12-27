import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Text } from "react-native-paper";
import { PageHeader, Panel, SectionHeading } from "../../src/components";
import { getPlans } from "../../src/backend";
import { MembershipPlan } from "../../src/data";
import { createCommonStyles, Palette, radius } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function PlansScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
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

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));
  const memberCount = plans.reduce((total, plan) => total + plan.members, 0);

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
    <ScrollView contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <PageHeader eyebrow="MEMBERSHIP OPTIONS" title="Plans" subtitle="Simple options that keep your members moving." />

      <Panel style={styles.summary}>
        <View style={styles.summaryIcon}><MaterialCommunityIcons name="layers-outline" size={20} color={colors.primary} /></View>
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryValue}>{plans.length}</Text>
          <Text style={styles.summaryLabel}>membership tiers</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryValue}>{memberCount}</Text>
          <Text style={styles.summaryLabel}>members enrolled</Text>
        </View>
      </Panel>

      <View style={commonStyles.section}>
        <SectionHeading title="Your membership plans" />
        {loading ? <ActivityIndicator color={colors.accent} style={styles.loading} /> : null}
        {error ? <Text style={styles.message}>{error}</Text> : null}
        {!loading && !error && !plans.length ? <Text style={styles.message}>No active plans are configured yet.</Text> : null}
        {plans.map((plan) => (
          <Panel key={plan.id} style={styles.planCard}>
            {plan.featured ? (
              <View style={styles.popularBadge}>
                <MaterialCommunityIcons name="star" size={10} color={colors.onPrimary} />
                <Text style={styles.popularText}>MOST POPULAR</Text>
              </View>
            ) : null}
            <View style={styles.planTop}>
              <View style={[styles.planIcon, plan.featured && styles.featuredIcon]}>
                <MaterialCommunityIcons name={plan.icon} size={20} color={plan.featured ? colors.onSecondary : colors.primary} />
              </View>
              <View style={styles.planTitleBlock}>
                <Text style={styles.planName}>{plan.name}</Text>
                <Text style={styles.planDescription}>{plan.description}</Text>
              </View>
              <View style={styles.priceBlock}>
                <Text style={styles.price}>{plan.price}</Text>
                <Text style={styles.period}>{plan.period}</Text>
              </View>
            </View>

            <View style={styles.planMemberCount}>
              <MaterialCommunityIcons name="account-group-outline" size={15} color={colors.muted} />
              <Text style={styles.planMemberText}><Text style={styles.planMemberStrong}>{plan.members}</Text> members on this plan</Text>
              <View style={styles.memberTrack}><View style={[styles.memberFill, { width: `${memberCount ? Math.round(plan.members / memberCount * 100) : 0}%` }]} /></View>
            </View>

            <View style={styles.featureList}>
              {plan.features.map((feature) => (
                <View key={feature} style={styles.featureRow}>
                  <MaterialCommunityIcons name="check-circle" size={16} color={plan.featured ? colors.secondary : colors.primary} />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
            </View>
          </Panel>
        ))}
      </View>

      <View style={styles.footnote}>
        <MaterialCommunityIcons name="information-outline" size={16} color={colors.muted} />
        <Text style={styles.footnoteText}>Plans and member counts come from your gym database.</Text>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  summary: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 22 },
  summaryIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: palette.primaryContainer, alignItems: "center", justifyContent: "center" },
  summaryCopy: { flex: 1, gap: 3 },
  summaryValue: { color: palette.text, fontSize: 21, fontWeight: "600" },
  summaryLabel: { color: palette.muted, fontSize: 10, fontWeight: "500" },
  summaryDivider: { width: 1, height: 39, backgroundColor: palette.outlineVariant, marginHorizontal: 2 },
  planCard: { padding: 20, gap: 19, borderRadius: 26 },
  popularBadge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.small, backgroundColor: palette.secondary },
  popularText: { color: palette.onSecondary, fontSize: 9, fontWeight: "700", letterSpacing: 0.5 },
  planTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  planIcon: { width: 48, height: 48, borderRadius: 17, backgroundColor: palette.surfaceContainerHigh, borderColor: palette.outlineVariant, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  featuredIcon: { backgroundColor: palette.secondary },
  planTitleBlock: { flex: 1, gap: 5 },
  planName: { color: palette.text, fontSize: 17, fontWeight: "600" },
  planDescription: { color: palette.muted, fontSize: 10, lineHeight: 14 },
  priceBlock: { alignItems: "flex-end", gap: 1 },
  price: { color: palette.text, fontSize: 22, fontWeight: "600" },
  period: { color: palette.muted, fontSize: 9 },
  planMemberCount: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 14, backgroundColor: palette.surfaceContainer },
  planMemberText: { color: palette.muted, fontSize: 10, flex: 1 },
  planMemberStrong: { color: palette.text, fontWeight: "600" },
  memberTrack: { width: 72, height: 5, borderRadius: 3, backgroundColor: palette.surfaceContainerHighest, overflow: "hidden" },
  memberFill: { height: "100%", borderRadius: 3, backgroundColor: palette.primary },
  featureList: { gap: 12, paddingTop: 1 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  featureText: { color: palette.text, fontSize: 12 },
  footnote: { flexDirection: "row", alignItems: "center", gap: 8 },
  footnoteText: { color: palette.muted, fontSize: 11, flex: 1 },
  loading: { paddingVertical: 24 },
  message: { color: palette.muted, fontSize: 12, lineHeight: 18 },
});
