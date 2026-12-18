import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const lightTheme = {
  isDark: false,
  background: "#ffffff",
  surface: "#ffffff",
  card: "#f6f6f6",
  text: "#111111",
  subtext: "#525252",
  muted: "#737373",
  border: "#e8e8e8",
  primary: "#0f766e",
  primarySoft: "#e8f3f1",
  primaryText: "#ffffff",
  secondary: "#737373",
  danger: "#dc2626",
  success: "#16a34a",
  placeholder: "#a3a3a3",
  tabBarBackground: "#ffffff",
  tabBarBorder: "#ececec",
  tabBarActive: "#0f766e",
  tabBarInactive: "#8a8a8a",
  shadow: "#000000",
};

export const darkTheme: typeof lightTheme = {
  isDark: true,
  background: "#000000",
  surface: "#0d0d0d",
  card: "#161616",
  text: "#f5f5f5",
  subtext: "#b5b5b5",
  muted: "#8a8a8a",
  border: "#262626",
  primary: "#0d9488",
  primarySoft: "rgba(13, 148, 136, 0.16)",
  primaryText: "#ffffff",
  secondary: "#8a8a8a",
  danger: "#fda4af",
  success: "#4ade80",
  placeholder: "#737373",
  tabBarBackground: "#000000",
  tabBarBorder: "#1f1f1f",
  tabBarActive: "#14b8a6",
  tabBarInactive: "#737373",
  shadow: "#000000",
};

export const fonts = {
  regular: "Inter_400Regular",
  semibold: "Inter_600SemiBold",
} as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;

export type ThemeColors = typeof lightTheme;
export type ThemeMode = "light" | "dark" | "automatic";

type ThemeModeContextValue = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  theme: ThemeColors;
  isDarkMode: boolean;
  ready: boolean;
};

const THEME_MODE_KEY = "app_theme_mode";

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null);

export function ThemeModeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("automatic");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_MODE_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored === "light" || stored === "dark" || stored === "automatic") {
          setModeState(stored);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setMode = (nextMode: ThemeMode) => {
    setModeState(nextMode);
    void AsyncStorage.setItem(THEME_MODE_KEY, nextMode);
  };

  const isDarkMode =
    mode === "automatic" ? systemScheme === "dark" : mode === "dark";

  const theme = isDarkMode ? darkTheme : lightTheme;

  const value = useMemo(
    () => ({ mode, setMode, theme, isDarkMode, ready }),
    [mode, theme, isDarkMode, ready],
  );

  return React.createElement(ThemeModeContext.Provider, { value }, children);
}

export function useThemeMode() {
  const context = useContext(ThemeModeContext);
  const systemScheme = useColorScheme();
  if (!context) {
    const isDarkMode = systemScheme === "dark";
    return {
      mode: "automatic" as ThemeMode,
      setMode: () => {},
      theme: isDarkMode ? darkTheme : lightTheme,
      isDarkMode,
      ready: true,
    };
  }
  return context;
}

export function useTheme(): ThemeColors {
  return useThemeMode().theme;
}

export function useIsDarkMode() {
  return useThemeMode().isDarkMode;
}

export default ThemeModeProvider;

