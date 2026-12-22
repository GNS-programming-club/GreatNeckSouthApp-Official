import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import EventRow, { EventRowPlaceholder } from '@/components/calendar/event-row';
import Card from '@/components/ui/card';
import SkeletonText, { ReservedSpace, useSkeletonRows } from '@/components/ui/skeleton-text';
import { Colors, FontWeight, IconSize, Spacing, Type } from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTheme } from '@/contexts/theme-context';
import { fromIsoDate } from '@/lib/day-letters';
import { loadStateFor } from '@/lib/load-state';
import { eventsOnDate, formatUpdatedAgo, nextEventAfter } from '@/lib/school-data';
import { EVENT_SAMPLES, HOME_EVENTS_ROWS, sampleRows } from '@/lib/skeleton-rows';

function shortDate(isoDate: string): string {
  return fromIsoDate(isoDate).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export default function EventsCard({ todayIso }: { todayIso: string }) {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const { calendar, status, refresh } = useSchoolData();
  const [isRetrying, setIsRetrying] = useState(false);
  const loadState = isRetrying ? 'loading' : loadStateFor(calendar !== null, status);

  const events = useMemo(() => calendar?.events ?? [], [calendar]);
  const todayEvents = useMemo(() => eventsOnDate(events, todayIso), [events, todayIso]);
  const nextEvent = useMemo(() => nextEventAfter(events, todayIso), [events, todayIso]);
  const placeholder = useSkeletonRows(
    HOME_EVENTS_ROWS,
    loadState === 'ready' && calendar ? todayEvents.length : null
  );

  const retryEvents = () => {
    setIsRetrying(true);
    refresh().finally(() => setIsRetrying(false));
  };

  return (
    <Card
      style={styles.card}
      onPress={() => router.push({ pathname: '/calendar', params: { date: todayIso } })}
    >
      <View style={styles.labelRow}>
        <Feather name="flag" size={IconSize.md} color={colors.primary} />
        <Text style={styles.label}>Today&apos;s events</Text>
      </View>

      {loadState === 'loading' && placeholder.rows === 0 ? (
        <View style={styles.list} accessible accessibilityLabel="Loading today's events">
          <SkeletonText style={styles.empty} sample="Nothing on the calendar today" />
          <SkeletonText
            style={styles.next}
            numberOfLines={2}
            sample="Next: Winter Concert II · Tue, Dec 22"
          />
        </View>
      ) : loadState === 'loading' ? (
        <View style={styles.list} accessible accessibilityLabel="Loading today's events">
          {sampleRows(placeholder.rows, EVENT_SAMPLES).map((sample, index) => (
            <EventRowPlaceholder key={index} sample={sample} />
          ))}
        </View>
      ) : loadState === 'failed' ? (
        <View style={styles.list}>
          <Text style={styles.empty}>Couldn&apos;t load school events</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={retryEvents}
            accessibilityRole="button"
            accessibilityLabel="Try loading school events again"
            hitSlop={{ top: Spacing.md, bottom: Spacing.md, left: Spacing.sm, right: Spacing.sm }}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : todayEvents.length > 0 ? (
        <View style={styles.list}>
          {todayEvents.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </View>
      ) : calendar ? (
        <View style={styles.list}>
          <Text style={styles.empty}>Nothing on the calendar today</Text>
          {nextEvent ? (
            <Text style={styles.next} numberOfLines={2}>
              Next: {nextEvent.title} · {shortDate(nextEvent.start.slice(0, 10))}
            </Text>
          ) : null}
        </View>
      ) : null}

      {calendar ? (
        <Text style={styles.footer}>{formatUpdatedAgo(calendar.generatedAt, new Date())}</Text>
      ) : loadState === 'loading' ? (
        <ReservedSpace>
          <Text style={styles.footer}>Updated just now</Text>
        </ReservedSpace>
      ) : null}
    </Card>
  );
}

const createStyles = (colors: (typeof Colors)['light']) =>
  StyleSheet.create({
    card: {
      gap: Spacing.md,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    label: {
      color: colors.text,
      fontSize: Type.heading.fontSize,
      fontWeight: Type.heading.fontWeight,
      letterSpacing: Type.heading.letterSpacing,
    },
    list: {
      gap: Spacing.md,
    },
    empty: {
      color: colors.mutedText,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.semibold,
    },
    next: {
      color: colors.text,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.semibold,
    },
    retryButton: {
      alignSelf: 'flex-start',
      paddingVertical: Spacing.xs,
    },
    retryText: {
      color: colors.primary,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
    footer: {
      color: colors.mutedText,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.semibold,
    },
  });
