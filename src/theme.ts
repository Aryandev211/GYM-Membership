import { StyleSheet } from "react-native";
import { configureFonts, MD3DarkTheme, MD3LightTheme } from "react-native-paper";
import type { MD3Theme } from "react-native-paper";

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

const materialPalettes: Record<ThemeMode, Omit<Palette,
  "accent" | "accentDark" | "text" | "muted" | "surfaceRaised" | "border" | "orange" | "red" | "blue" | "glassTint"
>> = {
  light: {
    primary: "#6750A4",
    onPrimary: "#FFFFFF",
    primaryContainer: "#EADDFF",
    onPrimaryContainer: "#21005D",
    secondary: "#625B71",
    onSecondary: "#FFFFFF",
    secondaryContainer: "#E8DEF8",
    onSecondaryContainer: "#1D192B",
    tertiary: "#7D5260",
    onTertiary: "#FFFFFF",
    tertiaryContainer: "#FFD8E4",
    onTertiaryContainer: "#31111D",
    error: "#B3261E",
    onError: "#FFFFFF",
    errorContainer: "#F9DEDC",
    onErrorContainer: "#410E0B",
    background: "#FEF7FF",
    surface: "#FEF7FF",
    surfaceContainerLowest: "#FFFFFF",
    surfaceContainerLow: "#F7F2FA",
    surfaceContainer: "#F3EDF7",
    surfaceContainerHigh: "#ECE6F0",
    surfaceContainerHighest: "#E6E0E9",
    onSurface: "#1D1B20",
    onSurfaceVariant: "#49454F",
    outline: "#79747E",
    outlineVariant: "#CAC4D0",
    inverseSurface: "#322F35",
    inverseOnSurface: "#F5EFF7",
    inversePrimary: "#D0BCFF",
    scrim: "#000000",
  },
  dark: {
    primary: "#D0BCFF",
    onPrimary: "#381E72",
    primaryContainer: "#4F378B",
    onPrimaryContainer: "#EADDFF",
    secondary: "#CCC2DC",
    onSecondary: "#332D41",
    secondaryContainer: "#4A4458",
    onSecondaryContainer: "#E8DEF8",
    tertiary: "#EFB8C8",
    onTertiary: "#492532",
    tertiaryContainer: "#633B48",
    onTertiaryContainer: "#FFD8E4",
    error: "#F2B8B5",
    onError: "#601410",
    errorContainer: "#8C1D18",
    onErrorContainer: "#F9DEDC",
    background: "#141218",
    surface: "#141218",
    surfaceContainerLowest: "#0F0D13",
    surfaceContainerLow: "#211F26",
    surfaceContainer: "#2B2930",
    surfaceContainerHigh: "#36343B",
    surfaceContainerHighest: "#413F46",
    onSurface: "#E6E0E9",
    onSurfaceVariant: "#CAC4D0",
    outline: "#938F99",
    outlineVariant: "#49454F",
    inverseSurface: "#E6E0E9",
    inverseOnSurface: "#322F35",
    inversePrimary: "#6750A4",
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
    orange: palette.tertiary,
    red: palette.error,
    blue: palette.secondary,
    glassTint: palette.surfaceContainer,
  };
};

export const getMaterialTheme = (mode: ThemeMode): MD3Theme => {
  const base = mode === "dark" ? MD3DarkTheme : MD3LightTheme;
  const palette = getPalette(mode);
  const onBackground = mode === "dark" ? "#E6E0E9" : "#1D1B20";
  const surfaceVariant = mode === "dark" ? "#49454F" : "#E7E0EC";
  const fonts = configureFonts();
  fonts.default = { ...fonts.default, fontFamily: "Roboto_400Regular" };
  fonts.displayLarge = { ...fonts.displayLarge, fontFamily: "Roboto_400Regular" };
  fonts.displayMedium = { ...fonts.displayMedium, fontFamily: "Roboto_400Regular" };
  fonts.displaySmall = { ...fonts.displaySmall, fontFamily: "Roboto_400Regular" };
  fonts.headlineLarge = { ...fonts.headlineLarge, fontFamily: "Roboto_400Regular" };
  fonts.headlineMedium = { ...fonts.headlineMedium, fontFamily: "Roboto_400Regular" };
  fonts.headlineSmall = { ...fonts.headlineSmall, fontFamily: "Roboto_400Regular" };
  fonts.titleLarge = { ...fonts.titleLarge, fontFamily: "Roboto_400Regular" };
  fonts.titleMedium = { ...fonts.titleMedium, fontFamily: "Roboto_500Medium" };
  fonts.titleSmall = { ...fonts.titleSmall, fontFamily: "Roboto_500Medium" };
  fonts.labelLarge = { ...fonts.labelLarge, fontFamily: "Roboto_500Medium" };
  fonts.labelMedium = { ...fonts.labelMedium, fontFamily: "Roboto_500Medium" };
  fonts.labelSmall = { ...fonts.labelSmall, fontFamily: "Roboto_500Medium" };
  fonts.bodyLarge = { ...fonts.bodyLarge, fontFamily: "Roboto_400Regular" };
  fonts.bodyMedium = { ...fonts.bodyMedium, fontFamily: "Roboto_400Regular" };
  fonts.bodySmall = { ...fonts.bodySmall, fontFamily: "Roboto_400Regular" };

  return {
    ...base,
    dark: mode === "dark",
    roundness: radius.medium,
    fonts,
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
      onBackground,
      surface: palette.surface,
      onSurface: palette.onSurface,
      surfaceVariant,
      onSurfaceVariant: palette.onSurfaceVariant,
      outline: palette.outline,
      outlineVariant: palette.outlineVariant,
      inverseSurface: palette.inverseSurface,
      inverseOnSurface: palette.inverseOnSurface,
      inversePrimary: palette.inversePrimary,
      scrim: palette.scrim,
      backdrop: mode === "dark" ? "rgba(0,0,0,0.6)" : "rgba(50,47,55,0.4)",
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
  small: 8,
  control: 12,
  medium: 16,
  card: 24,
  pill: 999,
};

export const typography = {
  display: { fontSize: 36, lineHeight: 44, fontWeight: "400" as const, letterSpacing: -0.5 },
  headline: { fontSize: 28, lineHeight: 36, fontWeight: "400" as const },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "500" as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  label: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const, letterSpacing: 0.1 },
};

export const createCommonStyles = (palette: Palette) => StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 860,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 24,
  },
  section: {
    gap: 14,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "500",
  },
  sectionAction: {
    color: palette.primary,
    fontSize: 13,
    fontWeight: "600",
  },
  panel: {
    backgroundColor: palette.surfaceContainerLow,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  eyebrow: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.7,
  },
});
