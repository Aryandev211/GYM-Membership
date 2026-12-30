import { Platform, StyleSheet } from "react-native";
import { configureFonts, MD3LightTheme } from "react-native-paper";
import type { MD3Theme } from "react-native-paper";

const webSansStack =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif';

export const fontFamilies = {
  regular: Platform.select<string>({ web: webSansStack, default: "GoogleSans_400Regular" }),
  medium: Platform.select<string>({ web: webSansStack, default: "GoogleSans_500Medium" }),
  bold: Platform.select<string>({ web: webSansStack, default: "GoogleSans_700Bold" }),
};

/**
 * Core brand wave & indigo palette inspired by the animated Duet-style login flow.
 */
export const brandWaveColors = {
  splashIndigo: "#3E44ED",
  deepMidnight: "#1B1E6B",
  royalIndigo: "#3B43EC",
  primaryButton: "#5256F5",
  primaryButtonHover: "#4347E8",
  skyPeriwinkle: "#6B9FFA",
  irisViolet: "#977AF9",
  orchidLavender: "#D27FFA",
} as const;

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
 * CSS backdrop-filter for frosted glass surfaces on Web.
 * Safely returns an empty object on native iOS/Android.
 */
export function webBackdropBlur(
  blurPx = 22,
  saturation = 180,
  brightness = 1.01,
): Record<string, unknown> {
  if (Platform.OS !== "web") return {};
  const filter = `blur(${blurPx}px) saturate(${saturation}%) brightness(${brightness})`;
  return {
    backdropFilter: filter,
    WebkitBackdropFilter: filter,
  };
}

/**
 * Smooth CSS transitions aligned with fluid cubic-bezier(0.16, 1, 0.3, 1) motion.
 */
export function webSmoothTransition(durationMs = 280): Record<string, unknown> {
  if (Platform.OS !== "web") return {};
  return {
    transitionProperty: "transform, box-shadow, background-color, border-color, opacity, color",
    transitionDuration: `${durationMs}ms`,
    transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
  };
}

/**
 * Soft daylight indigo-tinted card elevation & specular rim highlights.
 */
export function glassElevation(
  _mode: ThemeMode = "light",
  level: 1 | 2 | 3 = 1,
  withInsetHighlight = true,
) {
  if (Platform.OS === "web") {
    const insetLight =
      "inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -0.5px 0 rgba(20,22,46,0.03)";
    const outer = {
      1: "0 4px 14px rgba(24,29,88,0.05), 0 1px 3px rgba(24,29,88,0.04)",
      2: "0 10px 28px rgba(24,29,88,0.08), 0 2px 6px rgba(24,29,88,0.04)",
      3: "0 20px 48px rgba(24,29,88,0.12), 0 4px 14px rgba(24,29,88,0.06)",
    }[level];
    return {
      boxShadow: withInsetHighlight ? `${outer}, ${insetLight}` : outer,
    } as Record<string, unknown>;
  }

  const native = {
    1: { shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
    2: { shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.09, shadowRadius: 14, elevation: 4 },
    3: { shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.14, shadowRadius: 24, elevation: 8 },
  };
  return { shadowColor: "#1B1E6B", ...native[level] };
}

export const m3Elevation = glassElevation;

export type ThemeMode = "light";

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
 * Pulse Club Light Indigo-Wave Palette
 * Pearl #F4F6FC canvas layered with crisp #FFFFFF cards, #14162E primary ink,
 * #666A86 secondary slate, and #5256F5 / #977AF9 royal indigo-violet accents.
 */
const iosPalettes: Record<
  ThemeMode,
  Omit<
    Palette,
    "accent" | "accentDark" | "text" | "muted" | "surfaceRaised" | "border" | "orange" | "red" | "blue" | "glassTint"
  >
> = {
  light: {
    primary: "#5256F5", // Vivid royal indigo CTA from video
    onPrimary: "#FFFFFF",
    primaryContainer: "#EBECFF",
    onPrimaryContainer: "#4347E8",
    secondary: "#7A69FA", // Periwinkle violet wave accent
    onSecondary: "#FFFFFF",
    secondaryContainer: "#EFEAFE",
    onSecondaryContainer: "#5B48E2",
    tertiary: "#D27FFA", // Orchid lavender highlight
    onTertiary: "#2E0C47",
    tertiaryContainer: "#F9EBFF",
    onTertiaryContainer: "#8C30C9",
    error: "#E5484D",
    onError: "#FFFFFF",
    errorContainer: "#FEECEE",
    onErrorContainer: "#C62828",
    success: "#12B76A",
    onSuccess: "#FFFFFF",
    successContainer: "#ECFDF3",
    onSuccessContainer: "#027A48",
    warning: "#F59E0B",
    onWarning: "#FFFFFF",
    warningContainer: "#FEF3C7",
    onWarningContainer: "#B45309",
    background: "#F4F6FC", // Soft pearl-indigo canvas
    surface: "#FFFFFF",
    surfaceContainerLowest: "#FFFFFF",
    surfaceContainerLow: "#F8F9FE",
    surfaceContainer: "#EEF0FA",
    surfaceContainerHigh: "#FFFFFF",
    surfaceContainerHighest: "#E4E7F5",
    onSurface: "#14162E", // Deep indigo-slate primary ink
    onSurfaceVariant: "#666A86", // Muted cool slate copy
    outline: "#9CA2BE",
    outlineVariant: "#E6E8F3",
    inverseSurface: "#1C1F59",
    inverseOnSurface: "#FFFFFF",
    inversePrimary: "#7C89FF",
    scrim: "rgba(18, 21, 58, 0.45)",
    // Light frosted glass tokens
    glassSurfaceRegular: "rgba(255, 255, 255, 0.88)",
    glassSurfaceClear: "rgba(248, 249, 254, 0.78)",
    glassSurfaceElevated: "rgba(255, 255, 255, 0.96)",
    glassBorderTop: "rgba(255, 255, 255, 0.96)",
    glassBorderBottom: "rgba(20, 22, 46, 0.08)",
    glassShimmer: "rgba(82, 86, 245, 0.08)",
    glassOrbPrimary: "rgba(82, 86, 245, 0.14)",
    glassOrbSecondary: "rgba(122, 105, 250, 0.12)",
    glassOrbTertiary: "rgba(210, 127, 250, 0.10)",
  },
};

export const getPalette = (mode: ThemeMode = "light"): Palette => {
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

export const getMaterialTheme = (mode: ThemeMode = "light"): MD3Theme => {
  const base = MD3LightTheme;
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
    dark: false,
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
      backdrop: "rgba(20, 22, 46, 0.42)",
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
  control: 12,
  medium: 18,
  card: 24,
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
    },
  });
