import { Platform, StyleSheet } from "react-native";
import { configureFonts, MD3DarkTheme, MD3LightTheme } from "react-native-paper";
import type { MD3Theme } from "react-native-paper";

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
 * Subtle CSS backdrop-filter blur for translucent M3 surfaces on web.
 * Safely returns an empty object on native iOS/Android.
 */
export function webBackdropBlur(blurPx = 16): Record<string, unknown> {
  if (Platform.OS !== "web") return {};
  return {
    backdropFilter: `blur(${blurPx}px) saturate(160%)`,
    WebkitBackdropFilter: `blur(${blurPx}px) saturate(160%)`,
  };
}

/**
 * Subtle Material 3 elevation shadows tuned for light and dark themes.
 */
export function m3Elevation(mode: ThemeMode, level: 1 | 2 | 3 = 1) {
  if (Platform.OS === "web") {
    const shadows = {
      1: mode === "dark"
        ? "0px 1px 3px rgba(0,0,0,0.35), 0px 1px 2px rgba(0,0,0,0.28)"
        : "0px 1px 3px rgba(17,19,24,0.06), 0px 1px 2px rgba(17,19,24,0.04)",
      2: mode === "dark"
        ? "0px 4px 12px rgba(0,0,0,0.42), 0px 1px 3px rgba(0,0,0,0.32)"
        : "0px 4px 12px rgba(17,19,24,0.08), 0px 1px 3px rgba(17,19,24,0.05)",
      3: mode === "dark"
        ? "0px 8px 24px rgba(0,0,0,0.5), 0px 2px 6px rgba(0,0,0,0.36)"
        : "0px 8px 24px rgba(17,19,24,0.12), 0px 2px 6px rgba(17,19,24,0.06)",
    };
    return { boxShadow: shadows[level] } as Record<string, unknown>;
  }
  const native = {
    1: { shadowOffset: { width: 0, height: 1 }, shadowOpacity: mode === "dark" ? 0.25 : 0.05, shadowRadius: 3, elevation: 1 },
    2: { shadowOffset: { width: 0, height: 3 }, shadowOpacity: mode === "dark" ? 0.32 : 0.08, shadowRadius: 8, elevation: 3 },
    3: { shadowOffset: { width: 0, height: 6 }, shadowOpacity: mode === "dark" ? 0.4 : 0.12, shadowRadius: 16, elevation: 6 },
  };
  return { shadowColor: "#000000", ...native[level] };
}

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

const materialPalettes: Record<
  ThemeMode,
  Omit<
    Palette,
    "accent" | "accentDark" | "text" | "muted" | "surfaceRaised" | "border" | "orange" | "red" | "blue" | "glassTint"
  >
> = {
  light: {
    primary: "#0B57D0",
    onPrimary: "#FFFFFF",
    primaryContainer: "#D3E3FD",
    onPrimaryContainer: "#041E49",
    secondary: "#4C5F7A",
    onSecondary: "#FFFFFF",
    secondaryContainer: "#D3E2F8",
    onSecondaryContainer: "#0A1D36",
    tertiary: "#006B58",
    onTertiary: "#FFFFFF",
    tertiaryContainer: "#9FF2DC",
    onTertiaryContainer: "#00201A",
    error: "#B3261E",
    onError: "#FFFFFF",
    errorContainer: "#F9DEDC",
    onErrorContainer: "#410E0B",
    success: "#146C2E",
    onSuccess: "#FFFFFF",
    successContainer: "#C4EED0",
    onSuccessContainer: "#072711",
    warning: "#8F5100",
    onWarning: "#FFFFFF",
    warningContainer: "#FFDDB8",
    onWarningContainer: "#2E1500",
    background: "#F8F9FC",
    surface: "#F8F9FC",
    surfaceContainerLowest: "#FFFFFF",
    surfaceContainerLow: "#F1F4F9",
    surfaceContainer: "#EAEFF6",
    surfaceContainerHigh: "#E3E9F2",
    surfaceContainerHighest: "#DCE3EE",
    onSurface: "#1B1C1E",
    onSurfaceVariant: "#44474F",
    outline: "#74777F",
    outlineVariant: "#C4C6D0",
    inverseSurface: "#303134",
    inverseOnSurface: "#F1F3F4",
    inversePrimary: "#A8C7FA",
    scrim: "#000000",
  },
  dark: {
    primary: "#A8C7FA",
    onPrimary: "#062E6F",
    primaryContainer: "#0842A0",
    onPrimaryContainer: "#D3E3FD",
    secondary: "#B7C8E1",
    onSecondary: "#203249",
    secondaryContainer: "#364860",
    onSecondaryContainer: "#D3E2F8",
    tertiary: "#82D5BE",
    onTertiary: "#00382D",
    tertiaryContainer: "#005142",
    onTertiaryContainer: "#9FF2DC",
    error: "#F2B8B5",
    onError: "#601410",
    errorContainer: "#8C1D18",
    onErrorContainer: "#F9DEDC",
    success: "#6DD58C",
    onSuccess: "#0A3818",
    successContainer: "#0F5223",
    onSuccessContainer: "#C4EED0",
    warning: "#FFB95C",
    onWarning: "#4C2800",
    warningContainer: "#6D3A00",
    onWarningContainer: "#FFDDB8",
    background: "#111318",
    surface: "#111318",
    surfaceContainerLowest: "#0C0E13",
    surfaceContainerLow: "#191C22",
    surfaceContainer: "#1E222A",
    surfaceContainerHigh: "#282C35",
    surfaceContainerHighest: "#333741",
    onSurface: "#E2E2E9",
    onSurfaceVariant: "#C4C6D0",
    outline: "#8E9099",
    outlineVariant: "#44474F",
    inverseSurface: "#E2E2E9",
    inverseOnSurface: "#2E3036",
    inversePrimary: "#0B57D0",
    scrim: "#000000",
  },
};

export const getPalette = (mode: ThemeMode): Palette => {
  const palette = materialPalettes[mode];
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
    glassTint: palette.surfaceContainer,
  };
};

export const getMaterialTheme = (mode: ThemeMode): MD3Theme => {
  const base = mode === "dark" ? MD3DarkTheme : MD3LightTheme;
  const palette = getPalette(mode);

  const fontConfig = {
    displayLarge: {
      fontFamily: "Roboto_400Regular",
      fontSize: 57,
      fontWeight: "400" as const,
      letterSpacing: -0.25,
      lineHeight: 64,
    },
    displayMedium: {
      fontFamily: "Roboto_400Regular",
      fontSize: 45,
      fontWeight: "400" as const,
      letterSpacing: 0,
      lineHeight: 52,
    },
    displaySmall: {
      fontFamily: "Roboto_400Regular",
      fontSize: 36,
      fontWeight: "400" as const,
      letterSpacing: 0,
      lineHeight: 44,
    },
    headlineLarge: {
      fontFamily: "Roboto_400Regular",
      fontSize: 32,
      fontWeight: "400" as const,
      letterSpacing: 0,
      lineHeight: 40,
    },
    headlineMedium: {
      fontFamily: "Roboto_400Regular",
      fontSize: 28,
      fontWeight: "400" as const,
      letterSpacing: 0,
      lineHeight: 36,
    },
    headlineSmall: {
      fontFamily: "Roboto_500Medium",
      fontSize: 24,
      fontWeight: "500" as const,
      letterSpacing: 0,
      lineHeight: 32,
    },
    titleLarge: {
      fontFamily: "Roboto_500Medium",
      fontSize: 22,
      fontWeight: "500" as const,
      letterSpacing: 0,
      lineHeight: 28,
    },
    titleMedium: {
      fontFamily: "Roboto_500Medium",
      fontSize: 16,
      fontWeight: "500" as const,
      letterSpacing: 0.15,
      lineHeight: 24,
    },
    titleSmall: {
      fontFamily: "Roboto_500Medium",
      fontSize: 14,
      fontWeight: "500" as const,
      letterSpacing: 0.1,
      lineHeight: 20,
    },
    labelLarge: {
      fontFamily: "Roboto_500Medium",
      fontSize: 14,
      fontWeight: "500" as const,
      letterSpacing: 0.1,
      lineHeight: 20,
    },
    labelMedium: {
      fontFamily: "Roboto_500Medium",
      fontSize: 12,
      fontWeight: "500" as const,
      letterSpacing: 0.5,
      lineHeight: 16,
    },
    labelSmall: {
      fontFamily: "Roboto_500Medium",
      fontSize: 11,
      fontWeight: "500" as const,
      letterSpacing: 0.5,
      lineHeight: 16,
    },
    bodyLarge: {
      fontFamily: "Roboto_400Regular",
      fontSize: 16,
      fontWeight: "400" as const,
      letterSpacing: 0.15,
      lineHeight: 24,
    },
    bodyMedium: {
      fontFamily: "Roboto_400Regular",
      fontSize: 14,
      fontWeight: "400" as const,
      letterSpacing: 0.25,
      lineHeight: 20,
    },
    bodySmall: {
      fontFamily: "Roboto_400Regular",
      fontSize: 12,
      fontWeight: "400" as const,
      letterSpacing: 0.4,
      lineHeight: 16,
    },
    default: {
      fontFamily: "Roboto_400Regular",
      fontWeight: "400" as const,
      letterSpacing: 0,
    },
  };

  return {
    ...base,
    dark: mode === "dark",
    roundness: 4, // MD3 base unit so components scale accurately (cards=12-24, buttons=full, inputs=4/12)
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
        level1: palette.surfaceContainerLow,
        level2: palette.surfaceContainer,
        level3: palette.surfaceContainerHigh,
        level4: palette.surfaceContainerHigh,
        level5: palette.surfaceContainerHighest,
      },
      backdrop: mode === "dark" ? "rgba(0, 0, 0, 0.65)" : "rgba(17, 19, 24, 0.36)",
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
  xs: 4,
  small: 8,
  control: 12,
  medium: 16,
  card: 20,
  large: 28,
  pill: 999,
};

export const typography = {
  display: { fontFamily: "Roboto_400Regular", fontSize: 36, lineHeight: 44, fontWeight: "400" as const, letterSpacing: -0.25 },
  headline: { fontFamily: "Roboto_400Regular", fontSize: 28, lineHeight: 36, fontWeight: "400" as const },
  title: { fontFamily: "Roboto_500Medium", fontSize: 22, lineHeight: 28, fontWeight: "500" as const },
  body: { fontFamily: "Roboto_400Regular", fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  label: { fontFamily: "Roboto_500Medium", fontSize: 12, lineHeight: 16, fontWeight: "500" as const, letterSpacing: 0.25 },
};

export const createCommonStyles = (palette: Palette) =>
  StyleSheet.create({
    page: {
      width: "100%",
      maxWidth: 1160,
      alignSelf: "center",
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 112,
      gap: 20,
    },
    pageWide: {
      paddingHorizontal: 32,
      paddingTop: 24,
      paddingBottom: 48,
      gap: 24,
    },
    section: {
      gap: 12,
    },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 36,
    },
    sectionTitle: {
      color: palette.onSurface,
      fontFamily: "Roboto_500Medium",
      fontSize: 18,
      lineHeight: 24,
    },
    sectionAction: {
      color: palette.primary,
      fontFamily: "Roboto_500Medium",
      fontSize: 13,
    },
    panel: {
      backgroundColor: palette.surfaceContainerLowest,
      borderRadius: radius.card,
      borderColor: palette.outlineVariant,
      borderWidth: StyleSheet.hairlineWidth,
      overflow: "hidden",
    },
    eyebrow: {
      color: palette.onSurfaceVariant,
      fontFamily: "Roboto_500Medium",
      fontSize: 11,
      letterSpacing: 0.8,
      textTransform: "uppercase",
    },
  });
