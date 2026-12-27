import AsyncStorage from "@react-native-async-storage/async-storage";
import { PropsWithChildren, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getMaterialTheme, getPalette } from "./theme";
import type { Palette, ThemeMode } from "./theme";
import type { MD3Theme } from "react-native-paper";

type ThemeContextValue = {
  mode: ThemeMode;
  colors: Palette;
  paperTheme: MD3Theme;
  toggleTheme: () => void;
};

const THEME_STORAGE_KEY = "pulse-club-theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<ThemeMode>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(THEME_STORAGE_KEY).then((storedMode) => {
      if (!active) return;
      if (storedMode === "light" || storedMode === "dark") setMode(storedMode);
      setReady(true);
    }).catch((error: unknown) => {
      console.error("Could not restore the saved theme preference.", error);
      if (active) setReady(true);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    void AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch((error: unknown) => {
      console.error("Could not save the theme preference.", error);
    });
  }, [mode, ready]);

  const toggleTheme = useCallback(() => {
    setMode((currentMode) => currentMode === "light" ? "dark" : "light");
  }, []);
  const value = useMemo(() => ({
    mode,
    colors: getPalette(mode),
    paperTheme: getMaterialTheme(mode),
    toggleTheme,
  }), [mode, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useAppTheme must be used inside ThemeProvider.");
  return context;
}