import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import EventRow from '@/components/calendar/event-row';
import Card from '@/components/ui/card';
import EmptyState from '@/components/ui/empty-state';
import ListMarker from '@/components/ui/list-marker';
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
import { dayStatusFor, toIsoDate } from '@/lib/day-letters';
import { eventsOnDate, holidaysOnDate } from '@/lib/school-data';

type DayAgendaProps = {
  date: Date;
  menuItems: string[] | null;
  menuUnavailable: boolean;
  onRetryMenu: () => void;
};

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

  const { calendar, dayLetters, status } = useSchoolData();

  const isoDate = toIsoDate(date);
  const headline = `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
  const dayStatus = dayStatusFor(isoDate, dayLetters);
  const badge =
    dayStatus.kind === 'school'
      ? `Day ${dayStatus.letter}`
      : dayStatus.kind === 'no-school'
        ? 'No school'
        : null;

  const events = useMemo(() => calendar?.events ?? [], [calendar]);
  const dayEvents = useMemo(() => eventsOnDate(events, isoDate), [events, isoDate]);
  const dayHolidays = useMemo(() => holidaysOnDate(events, isoDate), [events, isoDate]);
  const unavailableText = status === 'loading' ? 'Loading…' : "Couldn't load school events";

  return (
    <Card>
      <View style={styles.headerRow}>
        <Text style={styles.headline}>{headline}</Text>
        {badge ? (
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
        ) : menuItems === null ? (
          <View style={styles.skeletonGroup}>
            <View style={[styles.skeletonLine, styles.skeletonWide]} />
            <View style={[styles.skeletonLine, styles.skeletonMid]} />
            <View style={[styles.skeletonLine, styles.skeletonNarrow]} />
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
        {dayEvents.length === 0 && calendar ? (
          <EmptyState icon="calendar" title="No events" message="Nothing is posted for this day." />
        ) : dayEvents.length === 0 ? (
          <Text style={styles.emptyText}>{unavailableText}</Text>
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
        {dayHolidays.length === 0 ? (
          <Text style={styles.emptyText}>{calendar ? 'No holidays' : unavailableText}</Text>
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
    skeletonGroup: {
      gap: Spacing.sm,
    },
    skeletonLine: {
      height: 12,
      borderRadius: radius.sm,
      borderCurve: 'continuous',
      backgroundColor: colors.surfaceAlt,
    },
    skeletonWide: {
      width: '82%',
    },
    skeletonMid: {
      width: '64%',
    },
    skeletonNarrow: {
      width: '48%',
    },
  });
