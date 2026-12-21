import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { useColorScheme as useDeviceColorScheme } from 'react-native';

import { ThemeCrossfade, type ThemeCrossfadeHandle } from '@/components/theme-crossfade';
import { isThemeMode, resolveTheme, type ResolvedTheme, type ThemeMode } from '@/lib/theme-modes';

interface ThemeContextType {
  themeMode: ThemeMode;
  actualTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const deviceColorScheme = useDeviceColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('auto');
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);
  const crossfadeRef = useRef<ThemeCrossfadeHandle>(null);

  const actualTheme: ResolvedTheme = resolveTheme(themeMode, deviceColorScheme);

  useEffect(() => {
    AsyncStorage.getItem('themeMode')
      .then((savedTheme) => {
        if (isThemeMode(savedTheme)) {
          setThemeModeState(savedTheme);
        }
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

    AsyncStorage.setItem('themeMode', mode).catch(() => undefined);
  };

  if (!isThemeLoaded) {
    return null;
  }

  return (
    <ThemeContext.Provider value={{ themeMode, actualTheme, setThemeMode }}>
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
