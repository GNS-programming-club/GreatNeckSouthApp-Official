import { router, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Colors,
  FontWeight,
  LineHeight,
  Radii,
  type RadiusScale,
  Spacing,
  Type,
} from '@/constants/theme';
import DecryptedText from '@/components/ui/decrypted-text';
import LockerBank from '@/components/ui/locker-bank';
import { useTabBarClearance } from '@/contexts/tab-bar-context';
import { useTheme } from '@/contexts/theme-context';
import { appCrashOverride } from '@/lib/crash-override';
import { resolveTheme } from '@/lib/theme-modes';

type Palette = (typeof Colors)['light'];

type CrashScreenProps = ErrorBoundaryProps & {
  colors: Palette;
  radius: RadiusScale;
  showsHomeButton: boolean;
  edgeSpace: { top: number; bottom: number };
};

const LOCKER_MAX_WIDTH = 300;
const MESSAGE_MAX_WIDTH = 280;
const MINIMUM_TOUCH_SIZE = 44;
const APP_EDGE_SPACE = {
  top: (initialWindowMetrics?.insets.top ?? 0) + Spacing.lg,
  bottom: (initialWindowMetrics?.insets.bottom ?? 0) + Spacing.lg,
};

function CrashScreen({
  error,
  retry,
  colors,
  radius,
  showsHomeButton,
  edgeSpace,
}: CrashScreenProps) {
  const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);
  const { width: windowWidth } = useWindowDimensions();
  const lockerWidth = Math.min(windowWidth - 2 * Spacing.xl, LOCKER_MAX_WIDTH);

  useEffect(() => {
    appCrashOverride.set('none');
  }, []);

  return (
    <ScrollView
      style={styles.scroller}
      contentContainerStyle={[
        styles.container,
        { paddingTop: edgeSpace.top, paddingBottom: edgeSpace.bottom },
      ]}
    >
      <LockerBank width={lockerWidth} colors={colors} />
      <View style={styles.textBlock}>
        <DecryptedText
          text="This screen got stuck."
          style={styles.title}
          scrambleColor={colors.primary}
        />
        <Text style={styles.message}>Give it another try. Your data is safe.</Text>
        {__DEV__ ? <Text style={styles.developerDetail}>{error.message}</Text> : null}
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={retry}
          accessibilityRole="button"
          style={styles.retryButton}
        >
          <Text style={styles.retryLabel}>Try again</Text>
        </TouchableOpacity>
        {showsHomeButton ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.navigate('/')}
            accessibilityRole="button"
            style={styles.homeButton}
          >
            <Text style={styles.homeLabel}>Go to Home</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </ScrollView>
  );
}

function useScreenEdgeSpace() {
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();

  return { top: insets.top + Spacing.lg, bottom: tabBarClearance };
}

export function ScreenErrorBoundary(props: ErrorBoundaryProps) {
  const { actualTheme } = useTheme();
  const edgeSpace = useScreenEdgeSpace();

  return (
    <CrashScreen
      {...props}
      colors={Colors[actualTheme]}
      radius={Radii[actualTheme]}
      showsHomeButton
      edgeSpace={edgeSpace}
    />
  );
}

export function HomeErrorBoundary(props: ErrorBoundaryProps) {
  const { actualTheme } = useTheme();
  const edgeSpace = useScreenEdgeSpace();

  return (
    <CrashScreen
      {...props}
      colors={Colors[actualTheme]}
      radius={Radii[actualTheme]}
      showsHomeButton={false}
      edgeSpace={edgeSpace}
    />
  );
}

export function AppErrorBoundary(props: ErrorBoundaryProps) {
  const deviceTheme = resolveTheme('auto', useColorScheme());

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <CrashScreen
      {...props}
      colors={Colors[deviceTheme]}
      radius={Radii[deviceTheme]}
      showsHomeButton={false}
      edgeSpace={APP_EDGE_SPACE}
    />
  );
}

const createStyles = (colors: Palette, radius: RadiusScale) =>
  StyleSheet.create({
    scroller: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: Spacing.xl,
      gap: Spacing.lg,
    },
    textBlock: {
      alignItems: 'center',
      gap: Spacing.xs,
    },
    title: {
      ...Type.heading,
      color: colors.text,
      textAlign: 'center',
    },
    message: {
      ...Type.body,
      color: colors.mutedText,
      lineHeight: LineHeight.relaxed,
      textAlign: 'center',
      maxWidth: MESSAGE_MAX_WIDTH,
    },
    developerDetail: {
      ...Type.caption,
      color: colors.mutedText,
      textAlign: 'center',
      maxWidth: MESSAGE_MAX_WIDTH,
      marginTop: Spacing.sm,
    },
    actions: {
      alignItems: 'center',
      gap: Spacing.sm,
    },
    retryButton: {
      minHeight: MINIMUM_TOUCH_SIZE,
      justifyContent: 'center',
      paddingHorizontal: Spacing.xl,
      borderRadius: radius.pill,
      borderCurve: 'continuous',
      backgroundColor: colors.primaryFill,
    },
    retryLabel: {
      ...Type.body,
      fontWeight: FontWeight.bold,
      color: colors.primaryText,
    },
    homeButton: {
      minHeight: MINIMUM_TOUCH_SIZE,
      justifyContent: 'center',
      paddingHorizontal: Spacing.lg,
    },
    homeLabel: {
      ...Type.body,
      fontWeight: FontWeight.semibold,
      color: colors.primary,
    },
  });
