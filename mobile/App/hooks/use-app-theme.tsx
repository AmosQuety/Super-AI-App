import { colorScheme, vars } from 'nativewind';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Config } from '../libs/config';
import {
  cssVariables,
  GRADIENTS,
  otherTheme,
  PALETTES,
  themeFromStored,
  type Gradients,
  type Palette,
  type ThemeName,
} from '../libs/theme';
import { storageService } from '../services/storage';

const THEME_VARIABLES = {
  dark: vars(cssVariables(PALETTES.dark)),
  light: vars(cssVariables(PALETTES.light)),
};

interface AppTheme {
  theme: ThemeName;
  palette: Palette;
  gradients: Gradients;
  toggleTheme: () => void;
}

const ThemeContext = createContext<AppTheme | null>(null);

// Reads the saved choice before drawing anything, so a light-mode user never sees a dark flash.
function useSavedTheme() {
  const [theme, setTheme] = useState<ThemeName | null>(null);

  useEffect(() => {
    storageService
      .getItem(Config.STORAGE_KEYS.THEME_PREFERENCE)
      .then((stored) => setTheme(themeFromStored(stored)));
  }, []);

  useEffect(() => {
    // Keeps `dark:` classes, the keyboard and system dialogs in step with the app's choice.
    if (theme) colorScheme.set(theme);
  }, [theme]);

  const toggleTheme = () => {
    if (!theme) return;
    const next = otherTheme(theme);
    setTheme(next);
    storageService.setItem(Config.STORAGE_KEYS.THEME_PREFERENCE, next);
  };

  return { theme, toggleTheme };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useSavedTheme();
  if (!theme) return null;

  const value = { theme, palette: PALETTES[theme], gradients: GRADIENTS[theme], toggleTheme };

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, THEME_VARIABLES[theme]]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useAppTheme(): AppTheme {
  const appTheme = useContext(ThemeContext);
  if (!appTheme) throw new Error('useAppTheme must be used inside ThemeProvider');
  return appTheme;
}
