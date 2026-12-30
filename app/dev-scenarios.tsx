import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon, { type IconName } from '@/components/ui/icon';
import { Redirect, Stack, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import PageHeader, { PageLargeTitle, useHeaderCollapse } from '@/components/tools/page-header';
import Card from '@/components/ui/card';
import Section from '@/components/ui/section';
import SegmentedControl, { type SegmentOption } from '@/components/ui/segmented-control';
import { useToast } from '@/components/ui/toast';
import { DEV_TOOLS_ENABLED } from '@/constants/flags';
import { Colors, FontWeight, IconSize, Spacing, Tracking, Type } from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTheme } from '@/contexts/theme-context';
import { useClockVersion } from '@/hooks/use-clock-version';
import { parseClockToSeconds } from '@/hooks/use-live-period';
import { appClock } from '@/lib/clock';
import { appCrashOverride, type CrashableScreen } from '@/lib/crash-override';
import { appDataOverride, type ForcedDataMode } from '@/lib/data-override';
import { toIsoDate } from '@/lib/day-letters';
import {
  buildScenarios,
  easternWallTimeToDate,
  nextSaturday,
  upcomingSchoolDay,
  type PeriodBounds,
  type Scenario,
} from '@/lib/dev-scenarios';
import { ONBOARDING_STORAGE_KEY } from '@/lib/onboarding';

import scheduleData from '@/assets/data/schedule.json';

type SpeedValue = '1' | '10' | '60';

const SPEED_OPTIONS: SegmentOption<SpeedValue>[] = [
  { value: '1', label: '1×' },
  { value: '10', label: '10×' },
  { value: '60', label: '60×' },
];

type CrashTarget = {
  screen: Exclude<CrashableScreen, 'none'>;
  title: string;
  route: '/' | '/calendar' | '/settings' | '/tools';
};

const CRASH_TARGETS: CrashTarget[] = [
  { screen: 'home', title: 'Crash Home', route: '/' },
  { screen: 'calendar', title: 'Crash Calendar', route: '/calendar' },
  { screen: 'settings', title: 'Crash Settings', route: '/settings' },
  { screen: 'tools', title: 'Crash Tools', route: '/tools' },
];

const DATA_MODE_OPTIONS: SegmentOption<ForcedDataMode>[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'loading', label: 'Loading' },
  { value: 'failed', label: 'Failed' },
];

const periodBounds: PeriodBounds[] = scheduleData.periods.flatMap((period) => {
  const startSeconds = parseClockToSeconds(period.start);
  const endSeconds = parseClockToSeconds(period.end);

  return startSeconds == null || endSeconds == null ? [] : [{ startSeconds, endSeconds }];
});

const scenarios = buildScenarios(periodBounds);

const MANUAL_CHECKS = [
  'Empty search: type "zzz" into Bus, Clubs or Courses.',
  'Course details: tap any course card in Courses to open its sheet.',
  'Sliding switch: Courses filter sheet, Sort By row.',
  'Press scale: hold any card on Home.',
  'Loading pulse: open Home with the network off, then turn it on.',
];

function useLiveClockLabel(): string {
  const [label, setLabel] = useState(() => describeClock());

  useEffect(() => {
    const syncLabel = () => setLabel(describeClock());
    const interval = setInterval(syncLabel, 1000);
    const unsubscribeFromClock = appClock.subscribe(syncLabel);

    return () => {
      clearInterval(interval);
      unsubscribeFromClock();
    };
  }, []);

  return label;
}

function describeClock(): string {
  if (!appClock.isOverridden()) {
    return 'Real time';
  }

  const fakeNow = appClock.now().toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });

  return `${fakeNow} at ${appClock.speed()}×`;
}

export default function DevScenarios() {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const toast = useToast();
  const { dayLetters } = useSchoolData();
  const clockLabel = useLiveClockLabel();
  useClockVersion();
  const isOverridden = appClock.isOverridden();
  const dataOverrides = useSyncExternalStore(appDataOverride.subscribe, appDataOverride.get);
  const collapse = useHeaderCollapse();

  if (!DEV_TOOLS_ENABLED) {
    return <Redirect href="/" />;
  }

  const startScenario = (scenario: Scenario) => {
    const realTodayIso = toIsoDate(new Date());
    const scenarioDate =
      scenario.day === 'weekend'
        ? nextSaturday(realTodayIso)
        : upcomingSchoolDay(realTodayIso, dayLetters);

    appClock.override(easternWallTimeToDate(scenarioDate, scenario.secondsOfDay), scenario.speed);
    router.navigate('/');
  };

  const backToRealData = () => {
    appClock.clear();
    appDataOverride.set('schoolData', 'normal');
    appDataOverride.set('lunch', 'normal');
  };

  const crashScreen = (target: CrashTarget) => {
    appCrashOverride.set(target.screen);
    router.navigate(target.route);
  };

  const replayFirstLaunch = async () => {
    await AsyncStorage.removeItem(ONBOARDING_STORAGE_KEY);
    router.replace('/welcome');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="Test Scenarios" collapse={collapse} />

      <Animated.ScrollView
        contentContainerStyle={styles.content}
        onScroll={collapse.onScroll}
        scrollEventThrottle={16}
      >
        <PageLargeTitle title="Test Scenarios" collapse={collapse} />
        <Card style={styles.statusCard}>
          <Text style={styles.label}>CLOCK</Text>
          <Text style={styles.statusValue}>{clockLabel}</Text>
          {isOverridden ? (
            <>
              <SegmentedControl
                options={SPEED_OPTIONS}
                value={String(appClock.speed()) as SpeedValue}
                onChange={(speed) => appClock.setSpeed(Number(speed))}
              />
              <ActionRow
                icon="rotate-ccw"
                title="Back to real time"
                onPress={backToRealData}
                styles={styles}
                colors={colors}
              />
            </>
          ) : null}
        </Card>

        <View style={styles.dataGroup}>
          <Card style={styles.statusCard}>
            <Text style={styles.label}>DATA</Text>
            <View style={styles.dataRow}>
              <Text style={styles.dataRowTitle}>School data</Text>
              <SegmentedControl
                options={DATA_MODE_OPTIONS}
                value={dataOverrides.schoolData}
                onChange={(mode) => appDataOverride.set('schoolData', mode)}
              />
            </View>
            <View style={styles.dataRow}>
              <Text style={styles.dataRowTitle}>Lunch</Text>
              <SegmentedControl
                options={DATA_MODE_OPTIONS}
                value={dataOverrides.lunch}
                onChange={(mode) => appDataOverride.set('lunch', mode)}
              />
            </View>
          </Card>
          <Text style={styles.dataNote}>
            Forces every screen to act as if nothing is saved on the phone.
          </Text>
        </View>

        <Section title="Time of day">
          <View style={styles.list}>
            {scenarios.map((scenario) => (
              <ActionRow
                key={scenario.id}
                icon={scenario.day === 'weekend' ? 'sun' : 'clock'}
                title={scenario.title}
                subtitle={scenario.description}
                onPress={() => startScenario(scenario)}
                styles={styles}
                colors={colors}
              />
            ))}
          </View>
        </Section>

        <Section title="Situations">
          <View style={styles.list}>
            <ActionRow
              icon="star"
              title="First launch"
              subtitle="Clears the welcome flag and opens the welcome flow."
              onPress={replayFirstLaunch}
              styles={styles}
              colors={colors}
            />
            <ActionRow
              icon="bell"
              title="Show toast"
              subtitle="Fires the reminder confirmation above the tab bar."
              onPress={() => toast.show('Event reminders on', 'bell')}
              styles={styles}
              colors={colors}
            />
          </View>
        </Section>

        <Section title="Crash a screen">
          <View style={styles.list}>
            {CRASH_TARGETS.map((target) => (
              <ActionRow
                key={target.screen}
                icon="alert-triangle"
                title={target.title}
                subtitle="Opens it and breaks it once, to show the crash screen."
                onPress={() => crashScreen(target)}
                styles={styles}
                colors={colors}
              />
            ))}
          </View>
        </Section>

        <Section title="Check by hand">
          <Card style={styles.list}>
            {MANUAL_CHECKS.map((check) => (
              <Text key={check} style={styles.manualCheck}>
                {check}
              </Text>
            ))}
          </Card>
        </Section>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

type ActionRowProps = {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  colors: typeof Colors.light;
};

function ActionRow({ icon, title, subtitle, onPress, styles, colors }: ActionRowProps) {
  return (
    <Card onPress={onPress} accessibilityLabel={title} style={styles.row}>
      <Icon name={icon} size={IconSize.md} color={colors.primary} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      <Icon name="chevron-right" size={IconSize.md} color={colors.mutedText} />
    </Card>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingHorizontal: Spacing.lg,
      gap: Spacing.xl,
      paddingBottom: Spacing.xxl,
    },
    statusCard: {
      gap: Spacing.sm,
    },
    label: {
      ...Type.label,
      letterSpacing: Tracking.uppercase,
      color: colors.mutedText,
    },
    statusValue: {
      ...Type.heading,
      color: colors.text,
    },
    dataGroup: {
      gap: Spacing.sm,
    },
    dataRow: {
      gap: Spacing.xs,
    },
    dataRowTitle: {
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.bold,
      color: colors.text,
    },
    dataNote: {
      ...Type.caption,
      color: colors.mutedText,
    },
    list: {
      gap: Spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.md,
    },
    rowText: {
      flex: 1,
      gap: Spacing.xxs,
    },
    rowTitle: {
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.bold,
      color: colors.text,
    },
    rowSubtitle: {
      ...Type.caption,
      color: colors.mutedText,
    },
    manualCheck: {
      ...Type.body,
      color: colors.text,
    },
  });
