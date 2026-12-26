import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { getMenuItemsForDay, getParsedMenuForMonth } from '@/api/daily-menu';
import DayAgenda from '@/components/calendar/day-agenda';
import MonthCalendar from '@/components/calendar/month-calendar';
import { useMonthMenu } from '@/components/calendar/use-month-menu';
import Screen from '@/components/ui/screen';
import SkeletonText, { ReservedSpace } from '@/components/ui/skeleton-text';
import Stagger from '@/components/ui/stagger';
import {
  Colors,
  Elevation,
  FontWeight,
  Radii,
  type RadiusScale,
  Spacing,
  Tracking,
  Type,
} from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTheme } from '@/contexts/theme-context';
import { useForcedCrash } from '@/hooks/use-forced-crash';
import { useSchoolDay } from '@/hooks/use-school-day';
import { useTodayIso } from '@/hooks/use-today-iso';
import { loadStateFor } from '@/lib/load-state';
import { formatUpdatedAgo } from '@/lib/school-data';

export { ScreenErrorBoundary as ErrorBoundary } from '@/components/ui/crash-screen';

const MINIMUM_REFRESH_SPINNER_MS = 800;
const PREDICTED_DAY_LETTER = 'A';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseLocalDate(dateString: string): Date {
  return new Date(`${dateString}T00:00:00`);
}

export default function CalendarScreen() {
  useForcedCrash('calendar');

  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const radius = Radii[actualTheme];
  const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);

  const params = useLocalSearchParams<{ date?: string }>();
  const paramDate =
    typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : null;

  const todayISO = useTodayIso();
  const today = useMemo(() => parseLocalDate(todayISO), [todayISO]);

  const [selectedDate, setSelectedDate] = useState<string>(paramDate ?? todayISO);

  const [previousParamDate, setPreviousParamDate] = useState(paramDate);

  if (paramDate !== previousParamDate) {
    setPreviousParamDate(paramDate);

    if (paramDate) {
      setSelectedDate(paramDate);
    }
  }

  const selectedDateObj = useMemo(() => parseLocalDate(selectedDate), [selectedDate]);

  const {
    menu,
    loading,
    error: menuError,
    reload: reloadMenu,
  } = useMonthMenu(selectedDateObj.getFullYear(), selectedDateObj.getMonth() + 1);

  const menuItems = useMemo<string[] | null>(() => {
    if (!menu) {
      return loading ? null : [];
    }

    const selectedMonth = selectedDateObj.getMonth() + 1;
    const selectedYear = selectedDateObj.getFullYear();

    if (menu.month !== selectedMonth || menu.year !== selectedYear) {
      return [];
    }

    return getMenuItemsForDay(menu, selectedDateObj.getDate());
  }, [loading, menu, selectedDateObj]);

  const handleDayPress = useCallback((dateString: string) => {
    setSelectedDate((current) => (current === dateString ? current : dateString));
  }, []);

  const handleMonthChange = useCallback((year: number, month: number) => {
    getParsedMenuForMonth(year, month).catch(() => undefined);
  }, []);

  const {
    calendar,
    dayLetters,
    status,
    isRefreshing: isSchoolDataRefreshing,
    refresh,
  } = useSchoolData();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const handlePullToRefresh = useCallback(async () => {
    setIsRefreshing(true);
    reloadMenu();

    try {
      await Promise.all([
        refresh(),
        new Promise((resolve) => setTimeout(resolve, MINIMUM_REFRESH_SPINNER_MS)),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [refresh, reloadMenu]);

  const todayStatus = useSchoolDay(todayISO);
  const isDayLetterLoading =
    todayStatus.kind === 'unknown' &&
    loadStateFor(dayLetters !== null, status, isSchoolDataRefreshing) === 'loading';
  const isCalendarLoading =
    loadStateFor(calendar !== null, status, isSchoolDataRefreshing) === 'loading';
  const heroLetter =
    todayStatus.kind === 'school'
      ? todayStatus.letter
      : todayStatus.kind === 'no-school'
        ? 'Off'
        : '—';
  const heroLabel = todayStatus.kind === 'no-school' ? 'No school' : 'Day letter';
  const heroDate = `${MONTHS_SHORT[today.getMonth()]} ${today.getDate()}, ${today.getFullYear()}`;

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
        <View style={styles.hero}>
          <View style={styles.heroPill}>
            <Text style={styles.heroPillText}>Today</Text>
          </View>
          <View style={styles.heroRow}>
            {isDayLetterLoading ? (
              <SkeletonText
                onAccent
                style={styles.heroLetter}
                sample={PREDICTED_DAY_LETTER}
                accessibilityLabel="Loading day letter"
              />
            ) : (
              <Text style={styles.heroLetter}>{heroLetter}</Text>
            )}
            <View style={styles.heroMeta}>
              <Text style={styles.heroMetaLabel}>{heroLabel}</Text>
              <Text style={styles.heroDate}>{heroDate}</Text>
            </View>
          </View>
        </View>

        <MonthCalendar
          selectedDate={selectedDate}
          today={todayISO}
          onDayPress={handleDayPress}
          onMonthChange={handleMonthChange}
        />

        <DayAgenda
          date={selectedDateObj}
          menuItems={menuItems}
          menuUnavailable={menuError}
          onRetryMenu={reloadMenu}
        />

        {calendar ? (
          <Text style={styles.updatedText}>
            {formatUpdatedAgo(calendar.generatedAt, new Date())}
          </Text>
        ) : isCalendarLoading ? (
          <ReservedSpace>
            <Text style={styles.updatedText}>Updated just now</Text>
          </ReservedSpace>
        ) : null}
      </Stagger>
    </Screen>
  );
}

const createStyles = (colors: (typeof Colors)['light'], radius: RadiusScale) =>
  StyleSheet.create({
    hero: {
      ...Elevation.raised,
      shadowColor: colors.shadow,
      backgroundColor: colors.primaryFill,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      paddingVertical: Spacing.xl,
      paddingHorizontal: Spacing.xl,
      gap: Spacing.md,
      overflow: 'hidden',
    },
    heroPill: {
      alignSelf: 'flex-start',
      backgroundColor: colors.onPrimarySoft,
      borderRadius: radius.pill,
      paddingVertical: Spacing.xs + 1,
      paddingHorizontal: Spacing.md,
    },
    heroPillText: {
      color: colors.primaryText,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.bold,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.lg,
    },
    heroLetter: {
      color: colors.primaryText,
      ...Type.hero,
    },
    heroMeta: {
      flex: 1,
      gap: Spacing.xs,
    },
    heroMetaLabel: {
      color: colors.onPrimaryMuted,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    heroDate: {
      color: colors.primaryText,
      fontSize: Type.heading.fontSize,
      fontWeight: FontWeight.bold,
    },
    updatedText: {
      color: colors.mutedText,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.semibold,
      paddingHorizontal: Spacing.xs,
    },
  });
