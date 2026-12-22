import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import EventRow, { EventRowPlaceholder } from '@/components/calendar/event-row';
import Card from '@/components/ui/card';
import ListMarker from '@/components/ui/list-marker';
import SkeletonText, { SkeletonShape, useSkeletonRows } from '@/components/ui/skeleton-text';
import {
  Colors,
  FontWeight,
  Radii,
  type RadiusScale,
  Spacing,
  Tracking,
  Type,
} from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTheme } from '@/contexts/theme-context';
import { useSchoolDay } from '@/hooks/use-school-day';
import { toIsoDate } from '@/lib/day-letters';
import { loadStateFor } from '@/lib/load-state';
import { eventsOnDate, holidaysOnDate } from '@/lib/school-data';
import {
  AGENDA_EVENTS_ROWS,
  AGENDA_HOLIDAYS_ROWS,
  AGENDA_LUNCH_ROWS,
  EVENT_SAMPLES,
  HOLIDAY_SAMPLES,
  LUNCH_SAMPLES,
  sampleRows,
} from '@/lib/skeleton-rows';

type DayAgendaProps = {
  date: Date;
  menuItems: string[] | null;
  menuUnavailable: boolean;
  onRetryMenu: () => void;
};

const PREDICTED_DAY_BADGE = 'Day A';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export default function DayAgenda({
  date,
  menuItems,
  menuUnavailable,
  onRetryMenu,
}: DayAgendaProps) {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const radius = Radii[actualTheme];
  const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);

  const { calendar, dayLetters, status, refresh } = useSchoolData();
  const [isRetrying, setIsRetrying] = useState(false);
  const calendarLoadState = isRetrying ? 'loading' : loadStateFor(calendar !== null, status);
  const lettersLoadState = isRetrying ? 'loading' : loadStateFor(dayLetters !== null, status);

  const isoDate = toIsoDate(date);
  const headline = `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
  const dayStatus = useSchoolDay(isoDate);
  const badge =
    dayStatus.kind === 'school'
      ? `Day ${dayStatus.letter}`
      : dayStatus.kind === 'no-school'
        ? 'No school'
        : null;
  const isBadgeLoading = dayStatus.kind === 'unknown' && lettersLoadState === 'loading';

  const events = useMemo(() => calendar?.events ?? [], [calendar]);
  const dayEvents = useMemo(() => eventsOnDate(events, isoDate), [events, isoDate]);
  const dayHolidays = useMemo(() => holidaysOnDate(events, isoDate), [events, isoDate]);
  const isCalendarShown = calendarLoadState === 'ready' && calendar !== null;
  const lunchPlaceholder = useSkeletonRows(
    AGENDA_LUNCH_ROWS,
    menuUnavailable || menuItems === null ? null : menuItems.length
  );
  const eventsPlaceholder = useSkeletonRows(
    AGENDA_EVENTS_ROWS,
    isCalendarShown ? dayEvents.length : null
  );
  const holidaysPlaceholder = useSkeletonRows(
    AGENDA_HOLIDAYS_ROWS,
    isCalendarShown ? dayHolidays.length : null
  );

  const retryCalendar = () => {
    setIsRetrying(true);
    refresh().finally(() => setIsRetrying(false));
  };

  return (
    <Card>
      <View style={styles.headerRow}>
        <Text style={styles.headline}>{headline}</Text>
        {isBadgeLoading ? (
          <SkeletonShape style={styles.letterBadge} textStyle={styles.letterText}>
            {PREDICTED_DAY_BADGE}
          </SkeletonShape>
        ) : badge ? (
          <View style={styles.letterBadge}>
            <Text style={styles.letterText}>{badge}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>Lunch</Text>
        {menuUnavailable ? (
          <View style={styles.itemList}>
            <Text style={styles.emptyText}>Menu unavailable</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onRetryMenu}
              accessibilityRole="button"
              hitSlop={{ top: Spacing.lg, bottom: Spacing.lg, left: Spacing.sm, right: Spacing.sm }}
            >
              <Text style={styles.retryLink}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : menuItems === null && lunchPlaceholder.rows === 0 ? (
          <SkeletonText
            style={styles.emptyText}
            sample="No lunch posted"
            accessibilityLabel="Loading lunch"
          />
        ) : menuItems === null ? (
          <View style={styles.itemList} accessible accessibilityLabel="Loading lunch">
            {sampleRows(lunchPlaceholder.rows, LUNCH_SAMPLES).map((sample, index) => (
              <View key={index} style={styles.itemRow}>
                <ListMarker style={styles.marker} />
                <SkeletonText style={styles.itemText} sample={sample} />
              </View>
            ))}
          </View>
        ) : menuItems.length === 0 ? (
          <Text style={styles.emptyText}>No lunch posted</Text>
        ) : (
          <View style={styles.itemList}>
            {menuItems.map((item, index) => (
              <View key={`${item}-${index}`} style={styles.itemRow}>
                <ListMarker style={styles.marker} />
                <Text style={styles.itemText}>{item}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.divider} />

      <View style={styles.group}>
        <Text style={styles.groupLabel}>Events</Text>
        {calendarLoadState === 'loading' && eventsPlaceholder.rows === 0 ? (
          <SkeletonText
            style={styles.emptyText}
            sample="No events"
            accessibilityLabel="Loading events"
          />
        ) : calendarLoadState === 'loading' ? (
          <View style={styles.itemList} accessible accessibilityLabel="Loading events">
            {sampleRows(eventsPlaceholder.rows, EVENT_SAMPLES).map((sample, index) => (
              <EventRowPlaceholder key={index} sample={sample} />
            ))}
          </View>
        ) : calendarLoadState === 'failed' ? (
          <View style={styles.itemList}>
            <Text style={styles.emptyText}>Couldn&apos;t load school events</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={retryCalendar}
              accessibilityRole="button"
              accessibilityLabel="Try loading school events again"
              hitSlop={{ top: Spacing.lg, bottom: Spacing.lg, left: Spacing.sm, right: Spacing.sm }}
            >
              <Text style={styles.retryLink}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : dayEvents.length === 0 ? (
          <Text style={styles.emptyText}>No events</Text>
        ) : (
          <View style={styles.itemList}>
            {dayEvents.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </View>
        )}
      </View>

      <View style={styles.divider} />

      <View style={styles.group}>
        <Text style={styles.groupLabel}>Holidays</Text>
        {calendarLoadState === 'loading' && holidaysPlaceholder.rows === 0 ? (
          <SkeletonText
            style={styles.emptyText}
            sample="No holidays"
            accessibilityLabel="Loading holidays"
          />
        ) : calendarLoadState === 'loading' ? (
          <View style={styles.itemList} accessible accessibilityLabel="Loading holidays">
            {sampleRows(holidaysPlaceholder.rows, HOLIDAY_SAMPLES).map((sample, index) => (
              <View key={index} style={styles.itemRow}>
                <ListMarker style={styles.marker} />
                <SkeletonText style={styles.itemText} sample={sample} />
              </View>
            ))}
          </View>
        ) : calendarLoadState === 'failed' ? (
          <Text style={styles.emptyText}>Couldn&apos;t load holidays</Text>
        ) : dayHolidays.length === 0 ? (
          <Text style={styles.emptyText}>No holidays</Text>
        ) : (
          <View style={styles.itemList}>
            {dayHolidays.map((holiday) => (
              <View key={holiday.id} style={styles.itemRow}>
                <ListMarker style={styles.marker} />
                <Text style={styles.itemText}>{holiday.title}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </Card>
  );
}

const createStyles = (colors: (typeof Colors)['light'], radius: RadiusScale) =>
  StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: Spacing.sm,
      marginBottom: Spacing.xs,
    },
    headline: {
      flex: 1,
      color: colors.text,
      fontSize: Type.heading.fontSize,
      fontWeight: Type.heading.fontWeight,
      letterSpacing: Type.heading.letterSpacing,
    },
    letterBadge: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.pill,
      borderCurve: 'continuous',
      paddingVertical: Spacing.xs,
      paddingHorizontal: Spacing.md,
    },
    letterText: {
      color: colors.primary,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.bold,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    group: {
      gap: Spacing.sm,
      paddingVertical: Spacing.xs,
    },
    groupLabel: {
      color: colors.mutedText,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.bold,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    itemList: {
      gap: Spacing.sm,
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: Spacing.md,
    },
    marker: {
      marginTop: 7,
    },
    itemText: {
      flex: 1,
      color: colors.text,
      fontSize: Type.body.fontSize,
      fontWeight: Type.body.fontWeight,
    },
    emptyText: {
      color: colors.mutedText,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.medium,
    },
    retryLink: {
      marginTop: Spacing.xs,
      color: colors.mutedText,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
    },
  });
