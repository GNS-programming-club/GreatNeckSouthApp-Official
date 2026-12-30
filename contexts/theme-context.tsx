import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { useColorScheme as useDeviceColorScheme } from 'react-native';

import { ThemeCrossfade, type ThemeCrossfadeHandle } from '@/components/theme-crossfade';
import {
  parseStoredThemeMode,
  resolveTheme,
  type ResolvedTheme,
  type ThemeMode,
} from '@/lib/theme-modes';

const THEME_MODE_STORAGE_KEY = 'themeMode';
const TAB_BAR_BLUR_STORAGE_KEY = 'tabBarBlur';

interface ThemeContextType {
  themeMode: ThemeMode;
  actualTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  isTabBarBlurEnabled: boolean;
  setTabBarBlurEnabled: (enabled: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const deviceColorScheme = useDeviceColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('auto');
  const [isTabBarBlurEnabled, setTabBarBlurEnabledState] = useState(false);
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);
  const crossfadeRef = useRef<ThemeCrossfadeHandle>(null);

  const actualTheme: ResolvedTheme = resolveTheme(themeMode, deviceColorScheme);

  useEffect(() => {
    AsyncStorage.multiGet([THEME_MODE_STORAGE_KEY, TAB_BAR_BLUR_STORAGE_KEY])
      .then(([[, savedTheme], [, savedTabBarBlur]]) => {
        setThemeModeState(parseStoredThemeMode(savedTheme));
        setTabBarBlurEnabledState(savedTabBarBlur === 'true');
      })
      .catch(() => undefined)
      .finally(() => setIsThemeLoaded(true));
  }, []);

  const setThemeMode = (mode: ThemeMode) => {
    const applyMode = () => setThemeModeState(mode);
    const crossfade = crossfadeRef.current;

    if (crossfade && resolveTheme(mode, deviceColorScheme) !== actualTheme) {
      crossfade.crossfadeInto(applyMode);
    } else {
      applyMode();
    }

    AsyncStorage.setItem(THEME_MODE_STORAGE_KEY, mode).catch(() => undefined);
  };

  const setTabBarBlurEnabled = (enabled: boolean) => {
    setTabBarBlurEnabledState(enabled);
    AsyncStorage.setItem(TAB_BAR_BLUR_STORAGE_KEY, String(enabled)).catch(() => undefined);
  };

  if (!isThemeLoaded) {
    return null;
  }

  return (
    <ThemeContext.Provider
      value={{ themeMode, actualTheme, setThemeMode, isTabBarBlurEnabled, setTabBarBlurEnabled }}
    >
      <ThemeCrossfade ref={crossfadeRef}>{children}</ThemeCrossfade>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
