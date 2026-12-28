import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurTargetView, BlurView, type BlurTargetViewProps } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
  ComponentRef,
  ComponentType,
  createContext,
  PropsWithChildren,
  ReactNode,
  RefObject,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  ActivityIndicator,
  Animated,
  ColorValue,
  Platform,
  StyleProp,
  StyleSheet,
  TurboModuleRegistry,
  View,
  ViewProps,
  ViewStyle,
} from "react-native";
import { Text } from "react-native-paper";
import type { LiquidGlassViewProps } from "@callstack/liquid-glass";
import { motionEasing, MotionSpringPress, useReducedMotion } from "./motion";
import {
  fontFamilies,
  glassElevation,
  radius as radiusTokens,
  ThemeMode,
  webBackdropBlur,
  webSmoothTransition,
  withAlpha,
} from "./theme";
import { useAppTheme } from "./theme-context";

export type LiquidGlassEffect = NonNullable<LiquidGlassViewProps["effect"]>;
export type LiquidGlassColorScheme = NonNullable<LiquidGlassViewProps["colorScheme"]>;

type CallstackLiquidGlassModule = {
  LiquidGlassView: ComponentType<LiquidGlassViewProps>;
  LiquidGlassContainerView: ComponentType<ViewProps & { spacing?: number }>;
  isLiquidGlassSupported: boolean;
};

type ExpoGlassEffectModule = {
  GlassView: ComponentType<
    ViewProps & {
      glassEffectStyle?: "clear" | "regular" | "none";
      tintColor?: ColorValue;
      isInteractive?: boolean;
      colorScheme?: "auto" | "light" | "dark";
    }
  >;
  GlassContainer: ComponentType<ViewProps & { spacing?: number }>;
  isLiquidGlassAvailable: () => boolean;
};

/**
 * Safely resolves @callstack/liquid-glass without crashing Expo Go on iOS
 * (where TurboModuleRegistry.getEnforcing('NativeLiquidGlassModule') would throw).
 */
function resolveCallstackLiquidGlass(): CallstackLiquidGlassModule | null {
  if (Platform.OS !== "ios") return null;
  try {
    const nativeModule = TurboModuleRegistry.get("NativeLiquidGlassModule");
    if (!nativeModule) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@callstack/liquid-glass") as CallstackLiquidGlassModule;
    if (mod?.isLiquidGlassSupported) return mod;
  } catch {
    return null;
  }
  return null;
}

/**
 * Secondary native iOS 26+ glass fallback via expo-glass-effect (works in Expo Go on iOS 26+).
 */
function resolveExpoGlassEffect(): ExpoGlassEffectModule | null {
  if (Platform.OS !== "ios") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-glass-effect") as ExpoGlassEffectModule;
    if (mod?.isLiquidGlassAvailable?.()) return mod;
  } catch {
    return null;
  }
  return null;
}

const callstackGlass = resolveCallstackLiquidGlass();
const expoGlass = !callstackGlass ? resolveExpoGlassEffect() : null;

export const isNativeLiquidGlassSupported = Boolean(callstackGlass || expoGlass);

type GlassBlurTargets = {
  backdropTargetRef: RefObject<ComponentRef<typeof View> | null> | null;
  pageTargetRef: RefObject<ComponentRef<typeof View> | null> | null;
};

const GlassBlurContext = createContext<GlassBlurTargets>({
  backdropTargetRef: null,
  pageTargetRef: null,
});

export function useGlassBlurTargets() {
  return useContext(GlassBlurContext);
}

/**
 * Subtle iOS-inspired ambient backdrop with gentle luminous orbs
 * giving glass cards clean depth in both Light (#F2F2F7) and Dark (#000000) modes.
 */
export function LiquidGlassBackdrop({ mode }: { mode: ThemeMode }) {
  const { colors } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== "web" || reducedMotion) {
      drift.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 14000,
          easing: motionEasing.standard,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 14000,
          easing: motionEasing.standard,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift, reducedMotion]);

  const orb1X = drift.interpolate({ inputRange: [0, 1], outputRange: [-20, 24] });
  const orb1Y = drift.interpolate({ inputRange: [0, 1], outputRange: [-16, 20] });
  const orb2X = drift.interpolate({ inputRange: [0, 1], outputRange: [22, -18] });
  const orb2Y = drift.interpolate({ inputRange: [0, 1], outputRange: [14, -20] });

  const orbBlurStyle = Platform.OS === "web"
    ? ({ filter: "blur(80px)" } as unknown as ViewStyle)
    : undefined;

  if (Platform.OS !== "web") {
    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: mode === "dark" ? "#000000" : "#F2F2F7" },
        ]}
      />
    );
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={
          mode === "dark"
            ? ["#000000", "#05070E", "#000000"]
            : ["#F2F2F7", "#F6F7FC", "#EFEFF5"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Top-left iOS systemBlue soft aura */}
      <Animated.View
        style={[
          styles.orbPrimary,
          orbBlurStyle,
          {
            backgroundColor: colors.glassOrbPrimary,
            transform: [{ translateX: orb1X }, { translateY: orb1Y }],
          },
        ]}
      />

      {/* Top-right iOS cyan/indigo soft aura */}
      <Animated.View
        style={[
          styles.orbSecondary,
          orbBlurStyle,
          {
            backgroundColor: colors.glassOrbSecondary,
            transform: [{ translateX: orb2X }, { translateY: orb2Y }],
          },
        ]}
      />

      {/* Bottom ambient glow */}
      <Animated.View
        style={[
          styles.orbTertiary,
          orbBlurStyle,
          {
            backgroundColor: colors.glassOrbTertiary,
            transform: [{ translateX: orb1X }],
          },
        ]}
      />
    </View>
  );
}

/**
 * Provides Android BlurTargetView sibling and ambient backdrop for screens/layouts.
 */
export function LiquidGlassCanvas({
  children,
  style,
  overlay,
}: PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  overlay?: ReactNode;
}>) {
  const { colors, mode } = useAppTheme();
  const backdropTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const pageTargetRef = useRef<ComponentRef<typeof View> | null>(null);

  const contextValue = useMemo(
    () => ({ backdropTargetRef, pageTargetRef }),
    [],
  );

  const BlurTarget = Platform.OS === "android"
    ? (BlurTargetView as ComponentType<BlurTargetViewProps>)
    : View;

  return (
    <GlassBlurContext.Provider value={contextValue}>
      <View style={[styles.canvasRoot, { backgroundColor: colors.background }, style]}>
        <BlurTarget ref={pageTargetRef} style={styles.canvasPageTarget}>
          <BlurTarget
            ref={backdropTargetRef}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          >
            <LiquidGlassBackdrop mode={mode} />
          </BlurTarget>
          {children}
        </BlurTarget>
        {overlay}
      </View>
    </GlassBlurContext.Provider>
  );
}

export type LiquidGlassSurfaceProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  effect?: LiquidGlassEffect;
  interactive?: boolean;
  animated?: boolean;
  animationDuration?: number;
  tintColor?: string;
  colorScheme?: LiquidGlassColorScheme;
  blurScope?: "backdrop" | "page";
  useNativeBlur?: boolean;
  elevationLevel?: 1 | 2 | 3;
  borderRadius?: number;
  blurIntensity?: number;
};

/**
 * Cross-platform iOS Liquid Glass surface:
 * - Native iOS 26+ dev build: @callstack/liquid-glass LiquidGlassView
 * - Native iOS 26+ Expo Go: expo-glass-effect GlassView
 * - Web: CSS backdrop-filter blur + specular rim & directional sheen
 * - Android & older iOS: crisp layered translucent glass + specular LinearGradient,
 *   plus hardware BlurView when `useNativeBlur` is enabled (used on floating bars).
 */
export function LiquidGlassSurface({
  children,
  style,
  contentStyle,
  effect = "regular",
  interactive = false,
  animated = true,
  animationDuration,
  tintColor,
  colorScheme,
  blurScope = "backdrop",
  useNativeBlur = false,
  elevationLevel = 1,
  borderRadius = radiusTokens.card,
  blurIntensity,
}: LiquidGlassSurfaceProps) {
  const { colors, mode } = useAppTheme();
  const { backdropTargetRef, pageTargetRef } = useGlassBlurTargets();
  const resolvedScheme: LiquidGlassColorScheme = colorScheme ?? mode;

  const renderedChildren = contentStyle ? (
    <View style={contentStyle}>{children}</View>
  ) : (
    children
  );

  if (effect === "none") {
    return <View style={[{ borderRadius }, style]}>{renderedChildren}</View>;
  }

  const resolvedTintColor =
    tintColor ?? (mode === "dark" ? (effect === "clear" ? colors.glassSurfaceClear : colors.glassSurfaceRegular) : undefined);

  // 1. Native @callstack/liquid-glass on supported iOS dev builds
  if (callstackGlass) {
    const NativeGlass = callstackGlass.LiquidGlassView;
    return (
      <NativeGlass
        effect={effect}
        interactive={interactive}
        animated={animated}
        animationDuration={animationDuration}
        tintColor={resolvedTintColor}
        colorScheme={resolvedScheme}
        style={[{ borderRadius, overflow: "hidden" }, style]}
      >
        {renderedChildren}
      </NativeGlass>
    );
  }

  // 2. Native Apple UIGlassEffect fallback via expo-glass-effect (iOS 26+ Expo Go)
  if (expoGlass) {
    const ExpoGlass = expoGlass.GlassView;
    return (
      <ExpoGlass
        glassEffectStyle={effect}
        isInteractive={interactive}
        tintColor={resolvedTintColor}
        colorScheme={resolvedScheme === "system" ? "auto" : resolvedScheme}
        style={[{ borderRadius, overflow: "hidden" }, style]}
      >
        {renderedChildren}
      </ExpoGlass>
    );
  }

  // 3. Cross-platform iOS-inspired Liquid Glass (Web, Android, older iOS)
  const isClear = effect === "clear";
  const resolvedIntensity = blurIntensity ?? (isClear ? 24 : 46);
  const baseFill = tintColor
    ? tintColor
    : isClear
      ? colors.glassSurfaceClear
      : colors.glassSurfaceRegular;
  const targetRef = blurScope === "page" ? pageTargetRef : backdropTargetRef;

  const specularTop = mode === "dark"
    ? isClear ? "rgba(255,255,255,0.025)" : "rgba(255,255,255,0.04)"
    : isClear ? "rgba(255,255,255,0.32)" : "rgba(255,255,255,0.42)";
  const specularBottom = "rgba(255,255,255,0)";

  const isWeb = Platform.OS === "web";
  const nativeBorderColor = mode === "dark"
    ? "rgba(255, 255, 255, 0.12)"
    : "rgba(60, 60, 67, 0.12)";

  // Skip Android elevation on translucent glass views so hardware shadows don't paint a grey wash inside them.
  const surfaceElevation = Platform.OS === "android"
    ? undefined
    : (glassElevation(mode, elevationLevel) as ViewStyle);

  const outerGlassStyle: ViewStyle = {
    borderRadius,
    overflow: "hidden",
    backgroundColor: baseFill,
    borderWidth: isWeb ? StyleSheet.hairlineWidth : 1,
    borderColor: isWeb ? colors.glassBorderBottom : nativeBorderColor,
    ...(isWeb ? { borderTopColor: colors.glassBorderTop } : undefined),
    ...surfaceElevation,
    ...(webBackdropBlur(isClear ? 16 : 24, 160, mode === "dark" ? 0.96 : 1.02) as ViewStyle),
    ...(webSmoothTransition(220) as ViewStyle),
  };

  if (isWeb) {
    return (
      <View style={[outerGlassStyle, style]}>
        <LinearGradient
          pointerEvents="none"
          colors={[specularTop, specularBottom]}
          locations={[0, 0.55]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {renderedChildren}
      </View>
    );
  }

  const shouldRenderBlur =
    Platform.OS === "ios" || (Platform.OS === "android" && useNativeBlur && Boolean(targetRef));

  return (
    <View style={[outerGlassStyle, style]}>
      {shouldRenderBlur ? (
        <BlurView
          pointerEvents="none"
          intensity={resolvedIntensity}
          tint={mode === "dark" ? "systemChromeMaterialDark" : "light"}
          blurMethod={Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined}
          blurTarget={Platform.OS === "android" ? targetRef ?? undefined : undefined}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {renderedChildren}
    </View>
  );
}

/**
 * Coordinates adjacent Liquid Glass elements:
 * - Native iOS 26+: LiquidGlassContainerView
 * - Android / Web / older iOS: clean flex container
 */
export function LiquidGlassContainer({
  spacing = 12,
  style,
  children,
}: PropsWithChildren<{
  spacing?: number;
  style?: StyleProp<ViewStyle>;
}>) {
  if (callstackGlass) {
    const Container = callstackGlass.LiquidGlassContainerView;
    return (
      <Container spacing={spacing} style={style}>
        {children}
      </Container>
    );
  }
  if (expoGlass) {
    const Container = expoGlass.GlassContainer;
    return (
      <Container spacing={spacing} style={style}>
        {children}
      </Container>
    );
  }
  return <View style={style}>{children}</View>;
}

export type LiquidGlassButtonVariant = "primary" | "tinted" | "glass" | "danger" | "ghost";

/**
 * Redesigned iOS-style Liquid Glass pill button with crisp gradient luminance,
 * specular top rim, spring bounce physics, and high-contrast Light/Dark legibility.
 */
export function LiquidGlassButton({
  children,
  onPress,
  icon,
  trailingIcon,
  variant = "primary",
  size = "medium",
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  contentStyle,
  accessibilityLabel,
}: {
  children: string;
  onPress?: () => void;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  trailingIcon?: keyof typeof MaterialCommunityIcons.glyphMap;
  variant?: LiquidGlassButtonVariant;
  size?: "small" | "medium" | "large";
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { colors, mode } = useAppTheme();

  const sizeConfig = {
    small: { height: 36, px: 14, fontSize: 13, iconSize: 16, gap: 6 },
    medium: { height: 44, px: 18, fontSize: 15, iconSize: 18, gap: 7 },
    large: { height: 50, px: 22, fontSize: 16, iconSize: 19, gap: 8 },
  }[size];

  const isPrimary = variant === "primary";
  const isGhost = variant === "ghost";

  const fgColor = {
    primary: colors.onPrimary,
    tinted: mode === "dark" ? "#64B5FF" : colors.primary,
    glass: colors.onSurface,
    danger: colors.error,
    ghost: colors.primary,
  }[variant];

  const shimmerColor = isPrimary
    ? "rgba(255,255,255,0.34)"
    : isGhost
      ? withAlpha(colors.primary, 0.14)
      : colors.glassShimmer;

  const buttonInner = (
    <View
      style={[
        styles.buttonInner,
        {
          minHeight: sizeConfig.height,
          paddingHorizontal: sizeConfig.px,
          gap: sizeConfig.gap,
        },
        contentStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator size={sizeConfig.iconSize - 2} color={fgColor} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon} size={sizeConfig.iconSize} color={fgColor} />
      ) : null}
      <Text
        numberOfLines={1}
        style={{
          color: fgColor,
          fontFamily: fontFamilies.medium,
          fontWeight: "600",
          fontSize: sizeConfig.fontSize,
          letterSpacing: -0.1,
        }}
      >
        {children}
      </Text>
      {trailingIcon && !loading ? (
        <MaterialCommunityIcons name={trailingIcon} size={sizeConfig.iconSize} color={fgColor} />
      ) : null}
    </View>
  );

  const renderSurface = () => {
    if (isGhost) {
      return <View style={{ borderRadius: radiusTokens.pill }}>{buttonInner}</View>;
    }

    if (isPrimary) {
      if (callstackGlass) {
        const NativeGlass = callstackGlass.LiquidGlassView;
        return (
          <NativeGlass
            effect="regular"
            interactive
            tintColor={colors.primary}
            colorScheme={mode}
            style={{ borderRadius: radiusTokens.pill, overflow: "hidden" }}
          >
            {buttonInner}
          </NativeGlass>
        );
      }
      return (
        <View
          style={[
            styles.primaryButtonShell,
            {
              borderColor: withAlpha(colors.primary, 0.8),
              ...(Platform.OS === "web" ? { borderTopColor: "rgba(255,255,255,0.44)" } : undefined),
              ...(glassElevation(mode, 2, false) as ViewStyle),
              ...(webSmoothTransition(200) as ViewStyle),
            },
          ]}
        >
          <LinearGradient
            colors={
              mode === "dark"
                ? ["#1F8FFF", "#0A84FF", "#006EE6"]
                : ["#0066DB", "#005FCC", "#0057BA"]
            }
            dither
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {Platform.OS === "web" ? (
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(255,255,255,0.22)", "rgba(255,255,255,0)"]}
              locations={[0, 0.5]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          {buttonInner}
        </View>
      );
    }

    const tintMap = {
      tinted: withAlpha(colors.primary, mode === "dark" ? 0.22 : 0.12),
      glass: colors.glassSurfaceRegular,
      danger: withAlpha(colors.error, mode === "dark" ? 0.22 : 0.11),
    }[variant];

    const borderMap = {
      tinted: withAlpha(colors.primary, mode === "dark" ? 0.36 : 0.22),
      glass: colors.glassBorderBottom,
      danger: withAlpha(colors.error, mode === "dark" ? 0.36 : 0.22),
    }[variant];

    return (
      <LiquidGlassSurface
        effect={variant === "glass" ? "regular" : "clear"}
        interactive
        tintColor={tintMap}
        borderRadius={radiusTokens.pill}
        elevationLevel={1}
        style={{
          borderColor: borderMap,
          ...(Platform.OS === "web"
            ? { borderTopColor: variant === "glass" ? colors.glassBorderTop : borderMap }
            : undefined),
        }}
      >
        {buttonInner}
      </LiquidGlassSurface>
    );
  };

  return (
    <MotionSpringPress
      onPress={onPress}
      disabled={disabled || loading}
      scaleTo={0.96}
      hoverScale={1.015}
      shimmerColor={shimmerColor}
      shimmerRadius={radiusTokens.pill}
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityRole="button"
      style={[fullWidth && styles.fullWidth, style]}
    >
      {renderSurface()}
    </MotionSpringPress>
  );
}

/**
 * Circular iOS Liquid Glass icon button with crisp specular rim and spring press.
 */
export function LiquidGlassIconButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 38,
  iconSize = 19,
  filled = false,
  color,
  style,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress?: () => void;
  accessibilityLabel: string;
  size?: number;
  iconSize?: number;
  filled?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, mode } = useAppTheme();
  const fg = color ?? (filled ? colors.onPrimary : colors.onSurface);
  const tint = filled
    ? colors.primary
    : mode === "dark"
      ? colors.glassSurfaceClear
      : "rgba(255, 255, 255, 0.78)";

  return (
    <MotionSpringPress
      onPress={onPress}
      scaleTo={0.91}
      hoverScale={1.06}
      shimmerColor={colors.glassShimmer}
      shimmerRadius={size / 2}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      style={style}
    >
      <LiquidGlassSurface
        effect={filled ? "regular" : "clear"}
        interactive
        tintColor={tint}
        borderRadius={size / 2}
        elevationLevel={filled ? 2 : 1}
        style={{ width: size, height: size }}
      >
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          <MaterialCommunityIcons name={icon} size={iconSize} color={fg} />
        </View>
      </LiquidGlassSurface>
    </MotionSpringPress>
  );
}

/**
 * Interactive iOS-styled Liquid Glass capsule chip for filters and plan selections.
 */
export function LiquidGlassChip({
  label,
  selected = false,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
}) {
  const { colors, mode } = useAppTheme();
  const tint = selected
    ? withAlpha(colors.primary, mode === "dark" ? 0.28 : 0.14)
    : colors.glassSurfaceRegular;
  const fg = selected
    ? mode === "dark"
      ? "#64B5FF"
      : colors.primary
    : colors.onSurfaceVariant;

  return (
    <MotionSpringPress
      onPress={onPress}
      scaleTo={0.95}
      hoverScale={1.03}
      shimmerColor={colors.glassShimmer}
      shimmerRadius={radiusTokens.pill}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <LiquidGlassSurface
        effect={selected ? "regular" : "clear"}
        interactive
        tintColor={tint}
        borderRadius={radiusTokens.pill}
        elevationLevel={1}
        style={
          selected
            ? {
                borderColor: withAlpha(colors.primary, mode === "dark" ? 0.5 : 0.35),
                ...(Platform.OS === "web"
                  ? { borderTopColor: withAlpha(colors.primary, mode === "dark" ? 0.65 : 0.45) }
                  : undefined),
              }
            : undefined
        }
      >
        <View style={styles.chipInner}>
          {icon ? <MaterialCommunityIcons name={icon} size={15} color={fg} /> : null}
          <Text
            variant="labelMedium"
            style={{
              color: fg,
              fontFamily: fontFamilies.medium,
              fontWeight: selected ? "600" : "500",
            }}
          >
            {label}
          </Text>
        </View>
      </LiquidGlassSurface>
    </MotionSpringPress>
  );
}

const styles = StyleSheet.create({
  canvasRoot: {
    flex: 1,
    position: "relative",
  },
  canvasPageTarget: {
    flex: 1,
  },
  orbPrimary: {
    position: "absolute",
    top: -110,
    left: -90,
    width: 340,
    height: 340,
    borderRadius: 170,
  },
  orbSecondary: {
    position: "absolute",
    top: 90,
    right: -120,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  orbTertiary: {
    position: "absolute",
    bottom: -100,
    left: "24%",
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  fullWidth: {
    width: "100%",
  },
  primaryButtonShell: {
    borderRadius: radiusTokens.pill,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  chipInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
