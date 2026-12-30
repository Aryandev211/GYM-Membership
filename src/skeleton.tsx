import { useEffect, useMemo, useRef } from "react";
import { Animated, DimensionValue, Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useReducedMotion } from "./motion";
import { Palette, radius, withAlpha } from "./theme";
import { useAppTheme } from "./theme-context";

const useNativeDriver = Platform.OS !== "web";

function useSkeletonPulse() {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 0.65 : 0.42)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(0.65);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.88,
          duration: 850,
          useNativeDriver,
        }),
        Animated.timing(opacity, {
          toValue: 0.42,
          duration: 850,
          useNativeDriver,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reducedMotion]);

  return opacity;
}

export function SkeletonBlock({
  width = "100%",
  height = 16,
  borderRadius = radius.small,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const opacity = useSkeletonPulse();

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: withAlpha(colors.onSurface, 0.1),
          opacity,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCircle({ size = 40 }: { size?: number }) {
  return <SkeletonBlock width={size} height={size} borderRadius={size / 2} />;
}

function SkeletonCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function OverviewSkeleton({ isDesktop }: { isDesktop: boolean }) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.stack}>
      <SkeletonCard style={isDesktop ? styles.row : styles.stack}>
        {[0, 1, 2, 3].map((item) => (
          <View key={item} style={[styles.kpiCell, isDesktop && { flex: 1 }]}>
            <SkeletonBlock width="58%" height={12} />
            <SkeletonBlock width="42%" height={30} />
            <SkeletonBlock width="70%" height={12} />
          </View>
        ))}
      </SkeletonCard>

      <View style={isDesktop ? styles.row : styles.stack}>
        <SkeletonCard style={isDesktop ? { flex: 1.5 } : undefined}>
          <SkeletonBlock width={140} height={18} />
          <SkeletonBlock width={210} height={12} />
          <View style={styles.chartBars}>
            {[42, 68, 54, 88, 60, 74, 92].map((pct, index) => (
              <View key={index} style={styles.chartBarCol}>
                <SkeletonBlock width="50%" height={pct} borderRadius={radius.xs} />
                <SkeletonBlock width={22} height={10} />
              </View>
            ))}
          </View>
        </SkeletonCard>

        <SkeletonCard style={isDesktop ? { flex: 1 } : undefined}>
          <SkeletonBlock width={120} height={18} />
          <SkeletonBlock width={150} height={12} />
          {[0, 1, 2].map((item) => (
            <View key={item} style={styles.inlineRow}>
              <SkeletonBlock width={36} height={36} borderRadius={radius.small} />
              <View style={styles.flexCol}>
                <SkeletonBlock width="62%" height={14} />
                <SkeletonBlock width="44%" height={11} />
              </View>
            </View>
          ))}
        </SkeletonCard>
      </View>

      <SkeletonCard>
        {[0, 1, 2, 3].map((item) => (
          <View key={item} style={styles.inlineRow}>
            <SkeletonCircle size={40} />
            <View style={styles.flexCol}>
              <SkeletonBlock width="45%" height={14} />
              <SkeletonBlock width="32%" height={12} />
            </View>
            <SkeletonBlock width={68} height={24} borderRadius={radius.pill} />
          </View>
        ))}
      </SkeletonCard>
    </View>
  );
}

export function MembersSkeleton({ showTable }: { showTable: boolean }) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (showTable) {
    return (
      <SkeletonCard>
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <View key={item} style={styles.inlineRow}>
            <SkeletonCircle size={36} />
            <View style={styles.flexCol}>
              <SkeletonBlock width="36%" height={14} />
              <SkeletonBlock width="24%" height={12} />
            </View>
            <SkeletonBlock width={84} height={14} />
            <SkeletonBlock width={72} height={24} borderRadius={radius.pill} />
            <SkeletonBlock width={88} height={14} />
          </View>
        ))}
      </SkeletonCard>
    );
  }

  return (
    <View style={styles.stack}>
      {[0, 1, 2, 3].map((item) => (
        <SkeletonCard key={item}>
          <View style={styles.inlineRow}>
            <SkeletonCircle size={40} />
            <View style={styles.flexCol}>
              <SkeletonBlock width="52%" height={15} />
              <SkeletonBlock width="70%" height={12} />
            </View>
            <SkeletonBlock width={64} height={24} borderRadius={radius.pill} />
          </View>
          <View style={styles.splitRow}>
            <SkeletonBlock width="28%" height={12} />
            <SkeletonBlock width="28%" height={12} />
            <SkeletonBlock width="28%" height={12} />
          </View>
        </SkeletonCard>
      ))}
    </View>
  );
}

export function CheckInSkeleton({ isDesktop }: { isDesktop: boolean }) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={isDesktop ? styles.row : styles.stack}>
      <SkeletonCard style={isDesktop ? { flex: 1.4 } : undefined}>
        {[0, 1, 2, 3].map((item) => (
          <View key={item} style={styles.inlineRow}>
            <SkeletonCircle size={40} />
            <View style={styles.flexCol}>
              <SkeletonBlock width="48%" height={15} />
              <SkeletonBlock width="36%" height={12} />
            </View>
            <SkeletonBlock width={88} height={32} borderRadius={radius.pill} />
          </View>
        ))}
      </SkeletonCard>
      <SkeletonCard style={isDesktop ? { flex: 1 } : undefined}>
        {[0, 1, 2].map((item) => (
          <View key={item} style={styles.inlineRow}>
            <SkeletonCircle size={38} />
            <View style={styles.flexCol}>
              <SkeletonBlock width="54%" height={14} />
              <SkeletonBlock width="40%" height={12} />
            </View>
          </View>
        ))}
      </SkeletonCard>
    </View>
  );
}

export function PlansSkeleton({ isWide }: { isWide: boolean }) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={isWide ? styles.row : styles.stack}>
      {[0, 1, 2].map((item) => (
        <SkeletonCard key={item} style={isWide ? { flex: 1 } : undefined}>
          <SkeletonBlock width={44} height={44} borderRadius={13} />
          <SkeletonBlock width="55%" height={22} />
          <SkeletonBlock width="82%" height={13} />
          <SkeletonBlock width="45%" height={34} />
          <SkeletonBlock width="100%" height={6} borderRadius={3} />
          <SkeletonBlock width="76%" height={14} />
          <SkeletonBlock width="68%" height={14} />
          <SkeletonBlock width="72%" height={14} />
        </SkeletonCard>
      ))}
    </View>
  );
}

export function CustomerPlansSkeleton({ isDesktop }: { isDesktop: boolean }) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={isDesktop ? styles.row : styles.stack}>
      {[0, 1, 2].map((item) => (
        <SkeletonCard key={item} style={isDesktop ? { flex: 1 } : undefined}>
          <SkeletonBlock width="50%" height={24} />
          <SkeletonBlock width="85%" height={14} />
          <SkeletonBlock width="100%" height={38} borderRadius={radius.pill} />
          <SkeletonBlock width="46%" height={34} />
          <SkeletonBlock width="78%" height={14} />
          <SkeletonBlock width="70%" height={14} />
          <SkeletonBlock width="100%" height={44} borderRadius={radius.pill} />
        </SkeletonCard>
      ))}
    </View>
  );
}

export function PortalSkeleton({ isDesktop }: { isDesktop: boolean }) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.stack}>
      <SkeletonCard>
        <SkeletonBlock width={90} height={12} />
        <SkeletonBlock width="48%" height={30} />
        <SkeletonBlock width="40%" height={15} />
        <View style={styles.splitRow}>
          <SkeletonBlock width={160} height={42} borderRadius={radius.pill} />
          <SkeletonBlock width={140} height={42} borderRadius={radius.pill} />
        </View>
      </SkeletonCard>
      <View style={isDesktop ? styles.row : styles.stack}>
        {[0, 1].map((item) => (
          <SkeletonCard key={item} style={isDesktop ? { flex: 1 } : undefined}>
            <SkeletonBlock width="100%" height={120} borderRadius={radius.medium} />
            <SkeletonBlock width="52%" height={20} />
            <SkeletonBlock width="88%" height={14} />
          </SkeletonCard>
        ))}
      </View>
    </View>
  );
}

export function CommunitySkeleton() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.stack}>
      {[0, 1].map((item) => (
        <SkeletonCard key={item}>
          <View style={styles.inlineRow}>
            <SkeletonCircle size={40} />
            <View style={styles.flexCol}>
              <SkeletonBlock width="38%" height={15} />
              <SkeletonBlock width="24%" height={12} />
            </View>
          </View>
          <SkeletonBlock width="100%" height={280} borderRadius={radius.medium} />
          <SkeletonBlock width="74%" height={14} />
          <View style={styles.splitRow}>
            <SkeletonBlock width={54} height={20} />
            <SkeletonBlock width={54} height={20} />
          </View>
        </SkeletonCard>
      ))}
    </View>
  );
}

export function ProfileSkeleton() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SkeletonCard>
      <View style={styles.inlineRow}>
        <SkeletonCircle size={76} />
        <View style={styles.flexCol}>
          <SkeletonBlock width="48%" height={18} />
          <SkeletonBlock width="62%" height={13} />
          <SkeletonBlock width={120} height={32} borderRadius={radius.pill} />
        </View>
      </View>
      <SkeletonBlock width="100%" height={50} borderRadius={radius.control} />
      <SkeletonBlock width="100%" height={50} borderRadius={radius.control} />
      <SkeletonBlock width="100%" height={96} borderRadius={radius.control} />
      <SkeletonBlock width={140} height={42} borderRadius={radius.pill} />
    </SkeletonCard>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    stack: { gap: 16 },
    row: { flexDirection: "row", gap: 16, alignItems: "stretch" },
    card: {
      backgroundColor: palette.surfaceContainerHigh,
      borderRadius: radius.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: withAlpha(palette.onSurface, 0.1),
      padding: 20,
      gap: 14,
    },
    kpiCell: { gap: 8, paddingVertical: 4 },
    chartBars: {
      height: 120,
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 10,
      paddingTop: 12,
    },
    chartBarCol: {
      flex: 1,
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 8,
    },
    inlineRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    splitRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flexWrap: "wrap",
    },
    flexCol: {
      flex: 1,
      gap: 6,
      minWidth: 0,
    },
  });
