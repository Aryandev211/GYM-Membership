import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { PageHeader, Panel, SectionHeading } from "../../src/components";
import { plans } from "../../src/data";
import { colors, commonStyles, radius } from "../../src/theme";

export default function PlansScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={commonStyles.page} showsVerticalScrollIndicator={false}>
      <PageHeader eyebrow="MEMBERSHIP OPTIONS" title="Plans" subtitle="Simple options that keep your members moving." />

      <Panel style={styles.summary}>
        <View style={styles.summaryIcon}><Ionicons name="layers-outline" size={20} color={colors.accent} /></View>
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryValue}>246</Text>
          <Text style={styles.summaryLabel}>active memberships</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryValue}>3</Text>
          <Text style={styles.summaryLabel}>available plans</Text>
        </View>
      </Panel>

      <View style={commonStyles.section}>
        <SectionHeading title="Your membership plans" />
        {plans.map((plan) => (
          <Panel key={plan.name} style={[styles.planCard, plan.featured && styles.featuredCard]}>
            {plan.featured ? (
              <View style={styles.popularBadge}>
                <Ionicons name="sparkles" size={11} color={colors.background} />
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
              <View style={styles.memberTrack}><View style={[styles.memberFill, { width: `${Math.round(plan.members / 246 * 100)}%` }]} /></View>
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
        <Text style={styles.footnoteText}>Prices and member counts are illustrative sample data.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  summary: { flexDirection: "row", alignItems: "center", gap: 13 },
  summaryIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accentDark, alignItems: "center", justifyContent: "center" },
  summaryCopy: { flex: 1, gap: 3 },
  summaryValue: { color: colors.text, fontSize: 21, fontWeight: "800" },
  summaryLabel: { color: colors.muted, fontSize: 10 },
  summaryDivider: { width: 1, height: 36, backgroundColor: colors.border, marginHorizontal: 2 },
  planCard: { padding: 17, gap: 17 },
  featuredCard: { borderColor: "#52653e", backgroundColor: "#151d15" },
  popularBadge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 9, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.accent },
  popularText: { color: colors.background, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  planTop: { flexDirection: "row", alignItems: "center", gap: 11 },
  planIcon: { width: 45, height: 45, borderRadius: 15, backgroundColor: colors.accentDark, alignItems: "center", justifyContent: "center" },
  featuredIcon: { backgroundColor: colors.accent },
  planTitleBlock: { flex: 1, gap: 4 },
  planName: { color: colors.text, fontSize: 16, fontWeight: "800" },
  planDescription: { color: colors.muted, fontSize: 10 },
  priceBlock: { alignItems: "flex-end", gap: 1 },
  price: { color: colors.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.7 },
  period: { color: colors.muted, fontSize: 9 },
  planMemberCount: { flexDirection: "row", alignItems: "center", gap: 6 },
  planMemberText: { color: colors.muted, fontSize: 10, flex: 1 },
  planMemberStrong: { color: colors.text, fontWeight: "800" },
  memberTrack: { width: 72, height: 5, borderRadius: 3, backgroundColor: "#29332b", overflow: "hidden" },
  memberFill: { height: "100%", borderRadius: 3, backgroundColor: colors.accent },
  featureList: { gap: 10, paddingTop: 14, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  featureText: { color: "#c5cec4", fontSize: 11 },
  footnote: { flexDirection: "row", alignItems: "center", gap: 8 },
  footnoteText: { color: colors.muted, fontSize: 11, flex: 1 },
});
