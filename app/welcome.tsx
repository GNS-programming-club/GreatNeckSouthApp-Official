import { Stack, useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import FeaturesPage from '@/components/welcome/features-page';
import IntroPage from '@/components/welcome/intro-page';
import PageDots from '@/components/welcome/page-dots';
import RemindersPage from '@/components/welcome/reminders-page';
import ThemePage from '@/components/welcome/theme-page';
import { completeOnboarding } from '@/components/welcome/use-onboarding-status';
import WelcomeBackdrop from '@/components/welcome/welcome-backdrop';
import { Colors, Radii, type RadiusScale, Spacing, Type } from '@/constants/theme';
import { useReminders } from '@/contexts/reminders-context';
import { useTheme } from '@/contexts/theme-context';
import { describeWelcomeStep } from '@/lib/onboarding';

const PAGE_COUNT = 4;
const PRESSED_SCALE = 0.98;

export default function WelcomeScreen() {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const radius = Radii[actualTheme];
  const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const footerClearance = { paddingBottom: Math.max(insets.bottom, Spacing.xl) };
  const pagerRef = useRef<ScrollViewInstance>(null);
  const { isPermissionDenied } = useReminders();
  const [pageIndex, setPageIndex] = useState(0);
  const [isBusy, setIsBusy] = useState(false);

  const step = describeWelcomeStep({ pageIndex, pageCount: PAGE_COUNT, isPermissionDenied });

  const goToPage = (index: number) => {
    pagerRef.current?.scrollTo({ x: index * width, animated: !reduceMotion });
    setPageIndex(index);
  };

  const handlePagerSettled = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPageIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  const finish = async () => {
    setIsBusy(true);
    await completeOnboarding().catch(() => undefined);
    router.replace('/');
  };

  const handlePrimaryPress = () => {
    switch (step.primaryAction) {
      case 'next':
        goToPage(pageIndex + 1);
        break;

      case 'finish':
        finish();
        break;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <WelcomeBackdrop />
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handlePagerSettled}
        style={styles.pager}
      >
        <IntroPage width={width} isActive={pageIndex === 0} />
        <FeaturesPage width={width} isActive={pageIndex === 1} />
        <ThemePage width={width} isActive={pageIndex === 2} />
        <RemindersPage
          width={width}
          isActive={pageIndex === 3}
          statusMessage={step.statusMessage}
        />
      </ScrollView>
      <View style={[styles.footer, footerClearance]}>
        <PageDots pageCount={PAGE_COUNT} activeIndex={pageIndex} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isBusy, busy: isBusy }}
          disabled={isBusy}
          onPress={handlePrimaryPress}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
        >
          <Text style={styles.primaryLabel}>{step.primaryLabel}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: (typeof Colors)['light'], radius: RadiusScale) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    pager: {
      flex: 1,
    },
    footer: {
      paddingHorizontal: Spacing.xl,
      paddingTop: Spacing.xl,
      gap: Spacing.lg,
    },
    primaryButton: {
      minHeight: Spacing.xxl + Spacing.lg,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      backgroundColor: colors.text,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryButtonPressed: {
      transform: [{ scale: PRESSED_SCALE }],
    },
    primaryLabel: {
      ...Type.heading,
      color: colors.background,
    },
  });
