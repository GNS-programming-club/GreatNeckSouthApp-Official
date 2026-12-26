import { ToastProvider } from '@/components/ui/toast';
import { ThemeTraits } from '@/constants/theme';
import { RemindersProvider } from '@/contexts/reminders-context';
import { SchoolDataProvider } from '@/contexts/school-data-context';
import { ThemeProvider as AppThemeProvider, useTheme } from '@/contexts/theme-context';
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from 'expo-router/react-navigation';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GestureHandlerRootView } from 'react-native-gesture-handler';

export { AppErrorBoundary as ErrorBoundary } from '@/components/ui/crash-screen';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function ThemedNavigation() {
  const { actualTheme } = useTheme();
  const navigationTheme = ThemeTraits[actualTheme].isDark ? DarkTheme : DefaultTheme;

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <BottomSheetModalProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
      </BottomSheetModalProvider>
      <StatusBar style={ThemeTraits[actualTheme].isDark ? 'light' : 'dark'} />
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppThemeProvider>
        <SchoolDataProvider>
          <RemindersProvider>
            <SafeAreaProvider>
              <ToastProvider>
                <ThemedNavigation />
              </ToastProvider>
            </SafeAreaProvider>
          </RemindersProvider>
        </SchoolDataProvider>
      </AppThemeProvider>
    </GestureHandlerRootView>
  );
}
