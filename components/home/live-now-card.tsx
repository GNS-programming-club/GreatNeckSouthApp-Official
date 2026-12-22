import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import MetalRim from '@/components/ui/metal-rim';
import RollingNumber from '@/components/ui/rolling-number';
import SkeletonText, { LoadableText, SkeletonShape } from '@/components/ui/skeleton-text';
import {
  Colors,
  Elevation,
  FontWeight,
  Radii,
  type RadiusScale,
  Spacing,
  ThemeTraits,
  Tracking,
  Type,
} from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTheme } from '@/contexts/theme-context';
import { useLivePeriod } from '@/hooks/use-live-period';
import { useSchoolDay } from '@/hooks/use-school-day';
import { useTodayIso } from '@/hooks/use-today-iso';
import type { DayLetter } from '@/lib/day-letters';
import { loadStateFor } from '@/lib/load-state';
import { nextSchoolDayLabel } from '@/lib/school-day';

const METAL_RIM_WIDTH = 3;
const PREDICTED_DAY_LETTER = 'A';

type LiveNowCardProps = {
  nextSchoolDay: { date: string; letter: DayLetter } | null;
};

export default function LiveNowCard({ nextSchoolDay }: LiveNowCardProps) {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const radius = Radii[actualTheme];
  const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);
  const router = useRouter();

  const { live: livePeriod } = useLivePeriod();
  const todayIso = useTodayIso();
  const schoolDay = useSchoolDay(todayIso);
  const { dayLetters, status, refresh } = useSchoolData();
  const [isRetrying, setIsRetrying] = useState(false);
  const lettersLoadState = isRetrying ? 'loading' : loadStateFor(dayLetters !== null, status);
  const isLettersLoading = schoolDay.kind === 'unknown' && lettersLoadState === 'loading';
  const isLettersFailed = schoolDay.kind === 'unknown' && lettersLoadState === 'failed';
  const isNoSchool = schoolDay.kind === 'no-school';
  const isUnknown = schoolDay.kind === 'unknown' && !isLettersLoading;
  const isSchoolPredicted = schoolDay.kind === 'school' || isLettersLoading;
  const live = isSchoolPredicted ? livePeriod : null;
  const todayLetter =
    schoolDay.kind === 'school' ? schoolDay.letter : isLettersLoading ? PREDICTED_DAY_LETTER : '—';
  const nextLabel = nextSchoolDayLabel(todayIso, nextSchoolDay);

  const isCurrent = live?.kind === 'current';
  const pillLead =
    isNoSchool || isUnknown ? 'Today' : live ? (isCurrent ? 'NOW' : 'NEXT') : `Day ${todayLetter}`;
  const pillTrail = isNoSchool
    ? 'Off'
    : isUnknown
      ? 'Unknown'
      : live
        ? `Period ${live.index + 1}`
        : 'Done';

  const retryLetters = () => {
    setIsRetrying(true);
    refresh().finally(() => setIsRetrying(false));
  };

  const pillContent = (
    <>
      {pillLead} <Text style={styles.pillTextSoft}>{pillTrail}</Text>
    </>
  );

  const card = (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => router.push('/tools/schedule')}
      accessibilityLabel={isLettersLoading ? "Loading today's schedule" : undefined}
      style={styles.field}
    >
      {isLettersLoading ? (
        <SkeletonShape onAccent style={styles.pill} textStyle={styles.pillText}>
          {pillContent}
        </SkeletonShape>
      ) : (
        <View style={styles.pill}>
          <Text style={styles.pillText}>{pillContent}</Text>
        </View>
      )}

      {live ? (
        <>
          <View style={styles.numeralRow}>
            {isLettersLoading ? (
              <SkeletonText
                onAccent
                style={[styles.numeral, styles.numeralDigits]}
                sample={String(live.minutesToBell)}
              />
            ) : (
              <RollingNumber value={live.minutesToBell} style={styles.numeral} />
            )}
            <LoadableText onAccent isLoading={isLettersLoading} style={styles.numeralLabel}>
              {`min to ${isCurrent ? 'bell' : 'start'}`}
            </LoadableText>
          </View>

          <LoadableText onAccent isLoading={isLettersLoading} style={styles.range}>
            {`${live.period.start} – ${live.period.end}`}
          </LoadableText>

          {isCurrent && isLettersLoading ? (
            <SkeletonShape onAccent style={styles.track} />
          ) : isCurrent ? (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${live.elapsedFraction * 100}%` }]} />
            </View>
          ) : (
            <LoadableText onAccent isLoading={isLettersLoading} style={styles.between}>
              {`Starts in ${live.minutesToBell} min`}
            </LoadableText>
          )}
        </>
      ) : isNoSchool ? (
        <>
          <Text style={styles.doneText}>No school today</Text>
          {nextLabel ? <Text style={styles.range}>{nextLabel}</Text> : null}
        </>
      ) : isLettersFailed ? (
        <>
          <Text style={styles.doneText}>Couldn&apos;t load the schedule</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={retryLetters}
            accessibilityRole="button"
            accessibilityLabel="Try loading the schedule again"
            hitSlop={{ top: Spacing.sm, bottom: Spacing.sm, left: Spacing.sm, right: Spacing.sm }}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </>
      ) : isUnknown ? (
        <>
          <Text style={styles.doneText}>Schedule unknown</Text>
          {nextLabel ? <Text style={styles.range}>{nextLabel}</Text> : null}
        </>
      ) : (
        <>
          <LoadableText onAccent isLoading={isLettersLoading} style={styles.doneText}>
            No more periods
          </LoadableText>
          <LoadableText onAccent isLoading={isLettersLoading} style={styles.range}>
            {nextLabel ?? 'See you tomorrow'}
          </LoadableText>
        </>
      )}
    </TouchableOpacity>
  );

  const metalRimColors = ThemeTraits[actualTheme].metalRim;

  if (metalRimColors) {
    return (
      <MetalRim colors={metalRimColors} borderWidth={METAL_RIM_WIDTH} borderRadius={radius.lg}>
        {card}
      </MetalRim>
    );
  }

  return card;
}

const createStyles = (colors: (typeof Colors)['light'], radius: RadiusScale) =>
  StyleSheet.create({
    field: {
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
    pill: {
      alignSelf: 'flex-start',
      backgroundColor: colors.onPrimarySoft,
      borderRadius: radius.pill,
      paddingVertical: Spacing.xs + 1,
      paddingHorizontal: Spacing.md,
    },
    pillText: {
      color: colors.primaryText,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.bold,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    retryButton: {
      alignSelf: 'flex-start',
      backgroundColor: colors.onPrimarySoft,
      borderRadius: radius.pill,
      borderCurve: 'continuous',
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.lg,
    },
    retryText: {
      color: colors.primaryText,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
    pillTextSoft: {
      color: colors.onPrimaryMuted,
      fontWeight: FontWeight.semibold,
    },
    numeralRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: Spacing.sm,
    },
    numeral: {
      color: colors.primaryText,
      ...Type.hero,
    },
    numeralDigits: {
      fontVariant: ['tabular-nums'],
      height: Type.hero.lineHeight,
    },
    numeralLabel: {
      color: colors.onPrimaryMuted,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    range: {
      color: colors.onPrimaryMuted,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.semibold,
    },
    track: {
      height: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.onPrimaryTrack,
      overflow: 'hidden',
    },
    fill: {
      height: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.primaryText,
    },
    between: {
      color: colors.onPrimaryMuted,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
    doneText: {
      color: colors.primaryText,
      fontSize: Type.title.fontSize,
      fontWeight: FontWeight.heavy,
      letterSpacing: Tracking.tight,
    },
  });
