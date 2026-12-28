import { Platform, StyleSheet } from "react-native";
import { configureFonts, MD3DarkTheme, MD3LightTheme } from "react-native-paper";
import type { MD3Theme } from "react-native-paper";

export const fontFamilies = {
  regular: "GoogleSans_400Regular",
  medium: "GoogleSans_500Medium",
  bold: "GoogleSans_700Bold",
};

/**
 * Converts a 6-digit hex color to an rgba() string with the requested opacity.
 */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * CSS backdrop-filter for Liquid Glass surfaces on Web.
 * Safely returns an empty object on native iOS/Android.
 */
export function webBackdropBlur(
  blurPx = 22,
  saturation = 180,
  brightness = 1.02,
): Record<string, unknown> {
  if (Platform.OS !== "web") return {};
  const filter = `blur(${blurPx}px) saturate(${saturation}%) brightness(${brightness})`;
  return {
    backdropFilter: filter,
    WebkitBackdropFilter: filter,
  };
}

/**
 * Smooth CSS transitions for interactive glass elements on Web.
 */
export function webSmoothTransition(durationMs = 220): Record<string, unknown> {
  if (Platform.OS !== "web") return {};
  return {
    transitionProperty: "transform, box-shadow, background-color, border-color, opacity",
    transitionDuration: `${durationMs}ms`,
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
  };
}

/**
 * Apple iOS Liquid Glass elevation & specular inset highlights.
 */
export function glassElevation(
  mode: ThemeMode,
  level: 1 | 2 | 3 = 1,
  withInsetHighlight = true,
) {
  if (Platform.OS === "web") {
    const insetLight = mode === "dark"
      ? "inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -0.5px 0 rgba(255,255,255,0.03)"
      : "inset 0 1px 0 rgba(255,255,255,0.92), inset 0 -0.5px 0 rgba(0,0,0,0.04)";
    const outer = {
      1: mode === "dark"
        ? "0 2px 10px rgba(0,0,0,0.45), 0 1px 2px rgba(0,0,0,0.3)"
        : "0 2px 10px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.03)",
      2: mode === "dark"
        ? "0 8px 24px rgba(0,0,0,0.55), 0 2px 6px rgba(0,0,0,0.35)"
        : "0 8px 24px rgba(0,0,0,0.07), 0 2px 6px rgba(0,0,0,0.04)",
      3: mode === "dark"
        ? "0 16px 40px rgba(0,0,0,0.68), 0 4px 12px rgba(0,0,0,0.4)"
        : "0 16px 40px rgba(0,0,0,0.11), 0 4px 12px rgba(0,0,0,0.05)",
    }[level];
    return {
      boxShadow: withInsetHighlight ? `${outer}, ${insetLight}` : outer,
    } as Record<string, unknown>;
  }

  const native = {
    1: { shadowOffset: { width: 0, height: 2 }, shadowOpacity: mode === "dark" ? 0.35 : 0.05, shadowRadius: 6, elevation: 2 },
    2: { shadowOffset: { width: 0, height: 5 }, shadowOpacity: mode === "dark" ? 0.45 : 0.08, shadowRadius: 12, elevation: 4 },
    3: { shadowOffset: { width: 0, height: 10 }, shadowOpacity: mode === "dark" ? 0.55 : 0.12, shadowRadius: 20, elevation: 8 },
  };
  return { shadowColor: "#000000", ...native[level] };
}

export const m3Elevation = glassElevation;

export type ThemeMode = "light" | "dark";

export type Palette = {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  success: string;
  onSuccess: string;
  successContainer: string;
  onSuccessContainer: string;
  warning: string;
  onWarning: string;
  warningContainer: string;
  onWarningContainer: string;
  background: string;
  surface: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  scrim: string;
  // iOS Liquid Glass tokens
  glassSurfaceRegular: string;
  glassSurfaceClear: string;
  glassSurfaceElevated: string;
  glassBorderTop: string;
  glassBorderBottom: string;
  glassShimmer: string;
  glassOrbPrimary: string;
  glassOrbSecondary: string;
  glassOrbTertiary: string;
  // Legacy aliases kept for compatibility
  accent: string;
  accentDark: string;
  text: string;
  muted: string;
  surfaceRaised: string;
  border: string;
  orange: string;
  red: string;
  blue: string;
  glassTint: string;
};

/**
 * Authentic Apple iOS System Colors (Light & Dark)
 * - Light: systemGroupedBackground (#F2F2F7), white glass cards, systemBlue (#007AFF)
 * - Dark: true systemBackground (#000000), secondarySystemGrouped (#1C1C1E), systemBlue (#0A84FF)
 */
const iosPalettes: Record<
  ThemeMode,
  Omit<
    Palette,
    "accent" | "accentDark" | "text" | "muted" | "surfaceRaised" | "border" | "orange" | "red" | "blue" | "glassTint"
  >
> = {
  light: {
    primary: "#005FCC",
    onPrimary: "#FFFFFF",
    primaryContainer: "#DCEBFF",
    onPrimaryContainer: "#004099",
    secondary: "#5856D6", // iOS systemIndigo
    onSecondary: "#FFFFFF",
    secondaryContainer: "#E5E5FA",
    onSecondaryContainer: "#2E2C94",
    tertiary: "#006B75",
    onTertiary: "#FFFFFF",
    tertiaryContainer: "#D4F4FA",
    onTertiaryContainer: "#004A54",
    error: "#B3261E",
    onError: "#FFFFFF",
    errorContainer: "#FFE5E3",
    onErrorContainer: "#9E140C",
    success: "#1B6E2F",
    onSuccess: "#FFFFFF",
    successContainer: "#DAF7E2",
    onSuccessContainer: "#0F5C24",
    warning: "#945000",
    onWarning: "#FFFFFF",
    warningContainer: "#FFF0D6",
    onWarningContainer: "#7A3D00",
    background: "#F2F2F7", // iOS systemGroupedBackground
    surface: "#F2F2F7",
    surfaceContainerLowest: "#FFFFFF", // secondarySystemGroupedBackground
    surfaceContainerLow: "#F9F9FB",
    surfaceContainer: "#EFEFF4",
    surfaceContainerHigh: "#E5E5EA", // systemGray5
    surfaceContainerHighest: "#D1D1D6", // systemGray4
    onSurface: "#000000", // iOS label
    onSurfaceVariant: "#6C6C70", // iOS secondaryLabel
    outline: "#8E8E93", // iOS systemGray
    outlineVariant: "#C6C6C8", // iOS opaqueSeparator
    inverseSurface: "#1C1C1E",
    inverseOnSurface: "#FFFFFF",
    inversePrimary: "#0A84FF",
    scrim: "#000000",
    // iOS Liquid Glass Light
    glassSurfaceRegular: "rgba(255, 255, 255, 0.78)",
    glassSurfaceClear: "rgba(255, 255, 255, 0.56)",
    glassSurfaceElevated: "rgba(255, 255, 255, 0.92)",
    glassBorderTop: "rgba(255, 255, 255, 0.96)",
    glassBorderBottom: "rgba(60, 60, 67, 0.14)",
    glassShimmer: "rgba(255, 255, 255, 0.65)",
    glassOrbPrimary: "rgba(0, 122, 255, 0.14)",
    glassOrbSecondary: "rgba(90, 200, 250, 0.16)",
    glassOrbTertiary: "rgba(88, 86, 214, 0.10)",
  },
  dark: {
    primary: "#0A84FF", // iOS dark systemBlue
    onPrimary: "#001426",
    primaryContainer: "#12345C",
    onPrimaryContainer: "#7AC0FF",
    secondary: "#5E5CE6", // iOS dark systemIndigo
    onSecondary: "#FFFFFF",
    secondaryContainer: "#25245C",
    onSecondaryContainer: "#B4B3FF",
    tertiary: "#64D2FF", // iOS dark systemTeal/Cyan
    onTertiary: "#002B36",
    tertiaryContainer: "#113D4D",
    onTertiaryContainer: "#9EE7FF",
    error: "#FF453A", // iOS dark systemRed
    onError: "#FFFFFF",
    errorContainer: "#4D1714",
    onErrorContainer: "#FF8A83",
    success: "#30D158", // iOS dark systemGreen
    onSuccess: "#042E10",
    successContainer: "#103D1D",
    onSuccessContainer: "#73EB91",
    warning: "#FF9F0A", // iOS dark systemOrange
    onWarning: "#381F00",
    warningContainer: "#4D3006",
    onWarningContainer: "#FFC266",
    background: "#000000", // iOS dark systemBackground
    surface: "#000000",
    surfaceContainerLowest: "#0B0E14",
    surfaceContainerLow: "#080A0F",
    surfaceContainer: "#0E121A",
    surfaceContainerHigh: "#141924",
    surfaceContainerHighest: "#1C2230",
    onSurface: "#F3F5F8",
    onSurfaceVariant: "#9AA3B2",
    outline: "#6E7787",
    outlineVariant: "#1F2633",
    inverseSurface: "#151A24",
    inverseOnSurface: "#F3F5F8",
    inversePrimary: "#52A8FF",
    scrim: "#000000",
    // iOS Liquid Glass Dark
    glassSurfaceRegular: "rgba(10, 13, 20, 0.86)",
    glassSurfaceClear: "rgba(15, 19, 29, 0.72)",
    glassSurfaceElevated: "rgba(12, 16, 24, 0.94)",
    glassBorderTop: "rgba(255, 255, 255, 0.13)",
    glassBorderBottom: "rgba(255, 255, 255, 0.06)",
    glassShimmer: "rgba(255, 255, 255, 0.14)",
    glassOrbPrimary: "rgba(10, 132, 255, 0.16)",
    glassOrbSecondary: "rgba(94, 92, 230, 0.12)",
    glassOrbTertiary: "rgba(100, 210, 255, 0.09)",
  },
};

export const getPalette = (mode: ThemeMode): Palette => {
  const palette = iosPalettes[mode];
  return {
    ...palette,
    accent: palette.primary,
    accentDark: palette.primaryContainer,
    text: palette.onSurface,
    muted: palette.onSurfaceVariant,
    surfaceRaised: palette.surfaceContainerHigh,
    border: palette.outlineVariant,
    orange: palette.warning,
    red: palette.error,
    blue: palette.primary,
    glassTint: palette.glassSurfaceRegular,
  };
};

export const getMaterialTheme = (mode: ThemeMode): MD3Theme => {
  const base = mode === "dark" ? MD3DarkTheme : MD3LightTheme;
  const palette = getPalette(mode);

  const fontConfig = {
    displayLarge: {
      fontFamily: fontFamilies.regular,
      fontSize: 57,
      fontWeight: "400" as const,
      letterSpacing: -0.25,
      lineHeight: 64,
    },
    displayMedium: {
      fontFamily: fontFamilies.regular,
      fontSize: 45,
      fontWeight: "400" as const,
      letterSpacing: 0,
      lineHeight: 52,
    },
    displaySmall: {
      fontFamily: fontFamilies.bold,
      fontSize: 34,
      fontWeight: "700" as const,
      letterSpacing: -0.4,
      lineHeight: 41,
    },
    headlineLarge: {
      fontFamily: fontFamilies.bold,
      fontSize: 32,
      fontWeight: "700" as const,
      letterSpacing: -0.35,
      lineHeight: 38,
    },
    headlineMedium: {
      fontFamily: fontFamilies.bold,
      fontSize: 28,
      fontWeight: "700" as const,
      letterSpacing: -0.3,
      lineHeight: 34,
    },
    headlineSmall: {
      fontFamily: fontFamilies.bold,
      fontSize: 24,
      fontWeight: "700" as const,
      letterSpacing: -0.25,
      lineHeight: 30,
    },
    titleLarge: {
      fontFamily: fontFamilies.medium,
      fontSize: 20,
      fontWeight: "600" as const,
      letterSpacing: -0.2,
      lineHeight: 26,
    },
    titleMedium: {
      fontFamily: fontFamilies.medium,
      fontSize: 17,
      fontWeight: "600" as const,
      letterSpacing: -0.15,
      lineHeight: 22,
    },
    titleSmall: {
      fontFamily: fontFamilies.medium,
      fontSize: 15,
      fontWeight: "600" as const,
      letterSpacing: -0.1,
      lineHeight: 20,
    },
    labelLarge: {
      fontFamily: fontFamilies.medium,
      fontSize: 15,
      fontWeight: "500" as const,
      letterSpacing: 0,
      lineHeight: 20,
    },
    labelMedium: {
      fontFamily: fontFamilies.medium,
      fontSize: 12,
      fontWeight: "500" as const,
      letterSpacing: 0.2,
      lineHeight: 16,
    },
    labelSmall: {
      fontFamily: fontFamilies.medium,
      fontSize: 11,
      fontWeight: "500" as const,
      letterSpacing: 0.2,
      lineHeight: 14,
    },
    bodyLarge: {
      fontFamily: fontFamilies.regular,
      fontSize: 17,
      fontWeight: "400" as const,
      letterSpacing: -0.1,
      lineHeight: 23,
    },
    bodyMedium: {
      fontFamily: fontFamilies.regular,
      fontSize: 15,
      fontWeight: "400" as const,
      letterSpacing: 0,
      lineHeight: 21,
    },
    bodySmall: {
      fontFamily: fontFamilies.regular,
      fontSize: 13,
      fontWeight: "400" as const,
      letterSpacing: 0.1,
      lineHeight: 18,
    },
    default: {
      fontFamily: fontFamilies.regular,
      fontWeight: "400" as const,
      letterSpacing: 0,
    },
  };

  return {
    ...base,
    dark: mode === "dark",
    roundness: 4,
    fonts: configureFonts({ config: fontConfig }),
    colors: {
      ...base.colors,
      primary: palette.primary,
      onPrimary: palette.onPrimary,
      primaryContainer: palette.primaryContainer,
      onPrimaryContainer: palette.onPrimaryContainer,
      secondary: palette.secondary,
      onSecondary: palette.onSecondary,
      secondaryContainer: palette.secondaryContainer,
      onSecondaryContainer: palette.onSecondaryContainer,
      tertiary: palette.tertiary,
      onTertiary: palette.onTertiary,
      tertiaryContainer: palette.tertiaryContainer,
      onTertiaryContainer: palette.onTertiaryContainer,
      error: palette.error,
      onError: palette.onError,
      errorContainer: palette.errorContainer,
      onErrorContainer: palette.onErrorContainer,
      background: palette.background,
      onBackground: palette.onSurface,
      surface: palette.surface,
      onSurface: palette.onSurface,
      surfaceVariant: palette.surfaceContainerHigh,
      onSurfaceVariant: palette.onSurfaceVariant,
      outline: palette.outline,
      outlineVariant: palette.outlineVariant,
      inverseSurface: palette.inverseSurface,
      inverseOnSurface: palette.inverseOnSurface,
      inversePrimary: palette.inversePrimary,
      scrim: palette.scrim,
      elevation: {
        level0: "transparent",
        level1: palette.surfaceContainerLowest,
        level2: palette.surfaceContainerLow,
        level3: palette.surfaceContainerHigh,
        level4: palette.surfaceContainerHigh,
        level5: palette.surfaceContainerHighest,
      },
      backdrop: mode === "dark" ? "rgba(0, 0, 0, 0.7)" : "rgba(0, 0, 0, 0.32)",
    },
  };
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  xs: 6,
  small: 10,
  control: 14,
  medium: 16,
  card: 22,
  large: 28,
  pill: 999,
};

export const typography = {
  display: { fontFamily: fontFamilies.bold, fontSize: 34, lineHeight: 41, fontWeight: "700" as const, letterSpacing: -0.4 },
  headline: { fontFamily: fontFamilies.bold, fontSize: 28, lineHeight: 34, fontWeight: "700" as const, letterSpacing: -0.3 },
  title: { fontFamily: fontFamilies.medium, fontSize: 20, lineHeight: 26, fontWeight: "600" as const, letterSpacing: -0.2 },
  body: { fontFamily: fontFamilies.regular, fontSize: 15, lineHeight: 21, fontWeight: "400" as const },
  label: { fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16, fontWeight: "500" as const, letterSpacing: 0.2 },
};

export const createCommonStyles = (palette: Palette) =>
  StyleSheet.create({
    page: {
      width: "100%",
      maxWidth: 1180,
      alignSelf: "center",
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 120,
      gap: 18,
    },
    pageWide: {
      paddingHorizontal: 32,
      paddingTop: 24,
      paddingBottom: 56,
      gap: 24,
    },
    section: {
      gap: 10,
    },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 34,
    },
    sectionTitle: {
      color: palette.onSurface,
      fontFamily: fontFamilies.medium,
      fontSize: 18,
      fontWeight: "600",
      lineHeight: 24,
    },
    sectionAction: {
      color: palette.primary,
      fontFamily: fontFamilies.medium,
      fontSize: 14,
    },
    panel: {
      backgroundColor: palette.glassSurfaceRegular,
      borderRadius: radius.card,
      borderColor: palette.glassBorderBottom,
      borderWidth: StyleSheet.hairlineWidth,
      overflow: "hidden",
    },
    eyebrow: {
      color: palette.onSurfaceVariant,
      fontFamily: fontFamilies.medium,
      fontSize: 12,
      letterSpacing: 0.4,
      textTransform: "uppercase",
    },
  });
