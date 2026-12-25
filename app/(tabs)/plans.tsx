import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageHeader, Panel, SectionHeading } from "../../src/components";
import { getPlans } from "../../src/backend";
import { MembershipPlan } from "../../src/data";
import { colors, commonStyles, radius } from "../../src/theme";

export default function PlansScreen() {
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
        <View style={styles.summaryIcon}><Ionicons name="layers-outline" size={20} color={colors.accent} /></View>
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
          <Panel key={plan.name} style={[styles.planCard, plan.featured && styles.featuredCard]}>
            {plan.featured ? (
              <View style={styles.popularBadge}>
                <Ionicons name="star" size={10} color={colors.background} />
                <Text style={styles.popularText}>MOST POPULAR</Text>
              </View>
            ) : null}
            <View style={styles.planTop}>
              <View style={[styles.planIcon, plan.featured && styles.featuredIcon]}>
                <Ionicons name={plan.icon} size={20} color={plan.featured ? colors.background : colors.accent} />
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
              <Ionicons name="people-outline" size={15} color={colors.muted} />
              <Text style={styles.planMemberText}><Text style={styles.planMemberStrong}>{plan.members}</Text> members on this plan</Text>
              <View style={styles.memberTrack}><View style={[styles.memberFill, { width: `${memberCount ? Math.round(plan.members / memberCount * 100) : 0}%` }]} /></View>
            </View>

            <View style={styles.featureList}>
              {plan.features.map((feature) => (
                <View key={feature} style={styles.featureRow}>
                  <Ionicons name="checkmark-circle" size={16} color={plan.featured ? colors.accent : "#809071"} />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
            </View>
          </Panel>
        ))}
      </View>

      <View style={styles.footnote}>
        <Ionicons name="information-circle-outline" size={16} color={colors.muted} />
        <Text style={styles.footnoteText}>Plans and member counts come from your gym database.</Text>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  summary: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.surfaceRaised, borderRadius: 22 },
  summaryIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.accentDark, alignItems: "center", justifyContent: "center" },
  summaryCopy: { flex: 1, gap: 3 },
  summaryValue: { color: colors.text, fontSize: 21, fontWeight: "800" },
  summaryLabel: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  summaryDivider: { width: 1, height: 39, backgroundColor: colors.border, marginHorizontal: 2 },
  planCard: { padding: 19, gap: 18, borderRadius: 25 },
  featuredCard: { borderColor: "#607944", backgroundColor: "#1b241a" },
  popularBadge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.accent },
  popularText: { color: colors.background, fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  planTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  planIcon: { width: 48, height: 48, borderRadius: 17, backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  featuredIcon: { backgroundColor: colors.accent },
  planTitleBlock: { flex: 1, gap: 5 },
  planName: { color: colors.text, fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  planDescription: { color: colors.muted, fontSize: 10, lineHeight: 14 },
  priceBlock: { alignItems: "flex-end", gap: 1 },
  price: { color: colors.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.7 },
  period: { color: colors.muted, fontSize: 9 },
  planMemberCount: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.035)" },
  planMemberText: { color: colors.muted, fontSize: 10, flex: 1 },
  planMemberStrong: { color: colors.text, fontWeight: "800" },
  memberTrack: { width: 72, height: 5, borderRadius: 3, backgroundColor: "#29332b", overflow: "hidden" },
  memberFill: { height: "100%", borderRadius: 3, backgroundColor: colors.accent },
  featureList: { gap: 12, paddingTop: 1 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  featureText: { color: "#d2d8d2", fontSize: 12 },
  footnote: { flexDirection: "row", alignItems: "center", gap: 8 },
  footnoteText: { color: colors.muted, fontSize: 11, flex: 1 },
  loading: { paddingVertical: 24 },
  message: { color: colors.muted, fontSize: 12, lineHeight: 18 },
});
