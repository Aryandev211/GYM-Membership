import { PropsWithChildren, createContext, useContext, useEffect, useMemo } from "react";
import { Platform } from "react-native";
import { getMaterialTheme, getPalette } from "./theme";
import type { Palette, ThemeMode } from "./theme";
import type { MD3Theme } from "react-native-paper";

type ThemeContextValue = {
  mode: ThemeMode;
  colors: Palette;
  paperTheme: MD3Theme;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const mode: ThemeMode = "light";
  const value = useMemo<ThemeContextValue>(() => ({
    mode,
    colors: getPalette(mode),
    paperTheme: getMaterialTheme(mode),
  }), []);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.style.colorScheme = "light";
      document.body.style.backgroundColor = value.colors.background;
    }
  }, [value.colors.background]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useAppTheme must be used inside ThemeProvider.");
  return context;
}
