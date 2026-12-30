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
  useState,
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
 * Subtle iOS-inspired ambient backdrop in dark mode (#000000).
 */
export function LiquidGlassBackdrop() {
  const { colors } = useAppTheme();
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}
    />
  );
}

/** Provides Android BlurTargetView siblings and a neutral screen backdrop. */
export function LiquidGlassCanvas({
  children,
  style,
  overlay,
}: PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  overlay?: ReactNode;
}>) {
  const { colors } = useAppTheme();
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
            <LiquidGlassBackdrop />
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
  const { colors } = useAppTheme();
  const { backdropTargetRef, pageTargetRef } = useGlassBlurTargets();
  const resolvedScheme: LiquidGlassColorScheme = colorScheme ?? "light";

  const renderedChildren = contentStyle ? (
    <View style={contentStyle}>{children}</View>
  ) : (
    children
  );

  if (effect === "none") {
    return <View style={[{ borderRadius }, style]}>{renderedChildren}</View>;
  }

  const resolvedTintColor =
    tintColor ?? (effect === "clear" ? colors.glassSurfaceClear : colors.glassSurfaceRegular);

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

  const specularTop = isClear ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.72)";
  const specularBottom = "rgba(255,255,255,0)";

  const isWeb = Platform.OS === "web";
  const nativeBorderColor = "rgba(20, 22, 46, 0.08)";

  // Skip Android elevation on translucent glass views so hardware shadows don't paint a grey wash inside them.
  const surfaceElevation = Platform.OS === "android"
    ? undefined
    : (glassElevation("light", elevationLevel) as ViewStyle);

  const outerGlassStyle: ViewStyle = {
    borderRadius,
    overflow: "hidden",
    backgroundColor: baseFill,
    borderWidth: isWeb ? StyleSheet.hairlineWidth : 1,
    borderColor: isWeb ? colors.glassBorderBottom : nativeBorderColor,
    ...(isWeb ? { borderTopColor: colors.glassBorderTop } : undefined),
    ...surfaceElevation,
    ...(webBackdropBlur(isClear ? 16 : 24, 160, 1.01) as ViewStyle),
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
          tint="light"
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

export type LiquidGlassButtonVariant = "primary" | "outline" | "tinted" | "glass" | "danger" | "ghost";

/** Apple-style capsule pill button with smooth hover transitions and subdued variants. */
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
  const { colors } = useAppTheme();
  const [hovered, setHovered] = useState(false);

  const sizeConfig = {
    small: { height: 34, px: 14, fontSize: 13, iconSize: 15, gap: 6 },
    medium: { height: 42, px: 20, fontSize: 15, iconSize: 17, gap: 8 },
    large: { height: 48, px: 24, fontSize: 16, iconSize: 18, gap: 8 },
  }[size];

  const isPrimary = variant === "primary";
  const isOutline = variant === "outline";
  const isGhost = variant === "ghost";

  const fgColor = {
    primary: colors.onPrimary,
    outline: hovered ? colors.onPrimary : colors.onPrimaryContainer,
    tinted: colors.onPrimaryContainer,
    glass: colors.onSurface,
    danger: colors.error,
    ghost: colors.onPrimaryContainer,
  }[variant];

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
          fontWeight: "500",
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
      return (
        <View
          style={[
            styles.primaryButtonShell,
            {
              borderRadius: radiusTokens.pill,
              backgroundColor: hovered ? "#4347E8" : colors.primary,
              borderColor: hovered ? "#5256F5" : withAlpha(colors.primary, 0.35),
              ...(webSmoothTransition(240) as ViewStyle),
            },
          ]}
        >
          {buttonInner}
        </View>
      );
    }

    if (isOutline) {
      return (
        <View
          style={[
            styles.primaryButtonShell,
            {
              borderRadius: radiusTokens.pill,
              backgroundColor: hovered ? colors.primary : "transparent",
              borderColor: hovered ? colors.primary : colors.onPrimaryContainer,
              borderWidth: 1,
              ...(webSmoothTransition(260) as ViewStyle),
            },
          ]}
        >
          {buttonInner}
        </View>
      );
    }

    const tintMap = {
      tinted: hovered ? withAlpha(colors.onPrimaryContainer, 0.18) : withAlpha(colors.onPrimaryContainer, 0.1),
      glass: hovered ? "rgba(238, 240, 251, 0.95)" : colors.glassSurfaceRegular,
      danger: hovered ? withAlpha(colors.error, 0.18) : withAlpha(colors.error, 0.1),
    }[variant];

    const borderMap = {
      tinted: withAlpha(colors.onPrimaryContainer, hovered ? 0.42 : 0.24),
      glass: colors.glassBorderBottom,
      danger: withAlpha(colors.error, hovered ? 0.42 : 0.24),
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
    <View
      style={[fullWidth && styles.fullWidth, style]}
      onMouseEnter={Platform.OS === "web" ? () => setHovered(true) : undefined}
      onMouseLeave={Platform.OS === "web" ? () => setHovered(false) : undefined}
    >
      <MotionSpringPress
        onPress={onPress}
        disabled={disabled || loading}
        scaleTo={0.98}
        hoverScale={1.006}
        accessibilityLabel={accessibilityLabel ?? children}
        accessibilityRole="button"
        style={fullWidth ? styles.fullWidth : undefined}
      >
        {renderSurface()}
      </MotionSpringPress>
    </View>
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
  const { colors } = useAppTheme();
  const fg = color ?? (filled ? colors.onPrimary : colors.onSurface);
  const tint = filled
    ? colors.primary
    : colors.glassSurfaceClear;

  return (
    <MotionSpringPress
      onPress={onPress}
      scaleTo={0.91}
      hoverScale={1.06}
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
  const { colors } = useAppTheme();
  const fg = selected
    ? colors.onPrimaryContainer
    : colors.onSurfaceVariant;

  return (
    <MotionSpringPress
      onPress={onPress}
      scaleTo={0.95}
      hoverScale={1.03}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <View
        style={[
          styles.chipSurface,
          selected && styles.chipSurfaceSelected,
          {
            backgroundColor: selected
              ? withAlpha(colors.onPrimaryContainer, 0.16)
              : colors.surfaceContainer,
            borderColor: selected
              ? withAlpha(colors.onPrimaryContainer, 0.36)
              : withAlpha(colors.onSurface, 0.1),
          },
        ]}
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
      </View>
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
  fullWidth: {
    width: "100%",
  },
  primaryButtonShell: {
    borderRadius: radiusTokens.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipSurface: {
    borderRadius: radiusTokens.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  chipSurfaceSelected: {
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
