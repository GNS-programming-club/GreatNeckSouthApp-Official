import { Redirect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import AnnouncementsCard from '@/components/home/announcements-card';
import EventsCard from '@/components/home/events-card';
import LiveNowCard from '@/components/home/live-now-card';
import { QuickActions } from '@/components/home/quick-actions';
import StatTile from '@/components/home/stat-tile';
import { WeekStrip } from '@/components/home/week-strip';
import Screen from '@/components/ui/screen';
import SkeletonText, { useSkeletonRows } from '@/components/ui/skeleton-text';
import Stagger from '@/components/ui/stagger';
import { useOnboardingStatus } from '@/components/welcome/use-onboarding-status';
import { Colors, FontWeight, Spacing, Type } from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTheme } from '@/contexts/theme-context';
import { useClockVersion } from '@/hooks/use-clock-version';
import { useForcedCrash } from '@/hooks/use-forced-crash';
import { useNextOpenSchoolDay, useSchoolDay } from '@/hooks/use-school-day';
import { useTodayIso } from '@/hooks/use-today-iso';
import { useTodayLunch } from '@/hooks/use-today-lunch';
import { appClock } from '@/lib/clock';
import { fromIsoDate, toIsoDate } from '@/lib/day-letters';
import { greetingFor } from '@/lib/greeting';
import { loadStateFor } from '@/lib/load-state';
import { HOME_LUNCH_ROWS, LUNCH_SAMPLES, sampleRows } from '@/lib/skeleton-rows';

export { HomeErrorBoundary as ErrorBoundary } from '@/components/ui/crash-screen';

const MINIMUM_REFRESH_SPINNER_MS = 800;
const PREDICTED_DAY_LETTER = 'A';
const LUNCH_LINE_LIMIT = 3;

export default function HomeScreen() {
  useForcedCrash('home');

  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const onboardingStatus = useOnboardingStatus();

  const todayIso = useTodayIso();
  useClockVersion();
  const now = appClock.now();
  const today = todayIso === toIsoDate(now) ? now : fromIsoDate(todayIso);
  const todayStatus = useSchoolDay(todayIso);
  const { refresh, dayLetters, status, isRefreshing: isSchoolDataRefreshing } = useSchoolData();
  const isDayLetterLoading =
    todayStatus.kind === 'unknown' &&
    loadStateFor(dayLetters !== null, status, isSchoolDataRefreshing) === 'loading';
  const upcomingSchoolDay = useNextOpenSchoolDay(todayIso);
  const todayLetter = todayStatus.kind === 'school' ? todayStatus.letter : null;
  const dayGlyph = todayLetter ?? (todayStatus.kind === 'no-school' ? 'Off' : '—');
  const greeting = greetingFor(now);
  const dateLabel = useMemo(() => {
    const weekday = today.toLocaleDateString(undefined, { weekday: 'long' });
    const monthDay = today.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

    return `${weekday}, ${monthDay}`;
  }, [today]);

  const { items: lunchItems, hasError: lunchError, retry: retryLunch } = useTodayLunch();
  const lunchLines = useMemo(
    () => (lunchItems ? lunchItems.slice(0, LUNCH_LINE_LIMIT) : []),
    [lunchItems]
  );
  const lunchPlaceholder = useSkeletonRows(
    HOME_LUNCH_ROWS,
    lunchItems === null ? null : lunchLines.length
  );

  const [isRefreshing, setIsRefreshing] = useState(false);
  const handlePullToRefresh = useCallback(async () => {
    setIsRefreshing(true);
    retryLunch();

    try {
      await Promise.all([
        refresh(),
        new Promise((resolve) => setTimeout(resolve, MINIMUM_REFRESH_SPINNER_MS)),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [refresh, retryLunch]);

  if (onboardingStatus === 'loading') {
    return null;
  }

  if (onboardingStatus === 'pending') {
    return <Redirect href="/welcome" />;
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handlePullToRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <Stagger>
        <View style={styles.header}>
          <Text style={styles.greeting}>{greeting}</Text>
          <Text style={styles.dateSubtitle}>{dateLabel}</Text>
        </View>

        <WeekStrip />

        <LiveNowCard nextSchoolDay={upcomingSchoolDay} />

        <View style={styles.row}>
          <StatTile
            label="Today's lunch"
            icon="coffee"
            onPress={lunchError ? retryLunch : () => router.push('/calendar')}
            style={styles.rowItem}
          >
            {lunchError ? (
              <View style={styles.lunchList}>
                <Text style={styles.tileMuted}>Menu unavailable</Text>
                <Text style={styles.daySub}>Tap to retry</Text>
              </View>
            ) : lunchItems === null && lunchPlaceholder.rows === 0 ? (
              <SkeletonText
                style={styles.tileMuted}
                sample="No menu posted"
                accessibilityLabel="Loading lunch"
              />
            ) : lunchItems === null ? (
              <View style={styles.lunchList} accessible accessibilityLabel="Loading lunch">
                {sampleRows(lunchPlaceholder.rows, LUNCH_SAMPLES).map((sample, index) => (
                  <SkeletonText key={index} style={styles.lunchItem} sample={sample} />
                ))}
              </View>
            ) : lunchLines.length === 0 ? (
              <Text style={styles.tileMuted}>
                {todayStatus.kind === 'no-school' ? 'No school lunch today' : 'No menu posted'}
              </Text>
            ) : (
              <View style={styles.lunchList}>
                {lunchLines.map((name, index) => (
                  <Text key={`${name}-${index}`} style={styles.lunchItem} numberOfLines={1}>
                    {name}
                  </Text>
                ))}
              </View>
            )}
          </StatTile>

          <StatTile
            label="Schedule"
            icon="calendar"
            onPress={() => router.push('/tools/schedule')}
            style={styles.rowItem}
          >
            {isDayLetterLoading ? (
              <SkeletonText
                style={styles.dayGlyph}
                sample={PREDICTED_DAY_LETTER}
                accessibilityLabel="Loading day type"
              />
            ) : (
              <Text style={styles.dayGlyph}>{dayGlyph}</Text>
            )}
            <Text style={styles.daySub}>
              {todayStatus.kind === 'no-school' ? 'No school' : 'Day type'}
            </Text>
          </StatTile>
        </View>

        <EventsCard todayIso={todayIso} />

        <AnnouncementsCard />

        <QuickActions />
      </Stagger>
    </Screen>
  );
}

const createStyles = (colors: (typeof Colors)['light']) =>
  StyleSheet.create({
    header: {
      gap: Spacing.sm,
      alignItems: 'flex-start',
    },
    greeting: {
      color: colors.text,
      fontSize: Type.display.fontSize,
      fontWeight: Type.display.fontWeight,
      letterSpacing: Type.display.letterSpacing,
    },
    dateSubtitle: {
      color: colors.mutedText,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.semibold,
    },
    row: {
      flexDirection: 'row',
      gap: Spacing.lg,
    },
    rowItem: {
      flex: 1,
    },
    tileMuted: {
      color: colors.mutedText,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.semibold,
    },
    lunchList: {
      gap: Spacing.xs,
    },
    lunchItem: {
      color: colors.text,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.bold,
    },
    dayGlyph: {
      color: colors.text,
      ...Type.hero,
    },
    daySub: {
      color: colors.mutedText,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
  });
