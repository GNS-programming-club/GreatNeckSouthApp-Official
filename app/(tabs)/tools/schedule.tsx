import Icon from '@/components/ui/icon';
import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import PageHeader, { PageLargeTitle, useHeaderCollapse } from '@/components/tools/page-header';
import Card from '@/components/ui/card';
import RollingNumber from '@/components/ui/rolling-number';
import SkeletonText, { LoadableText, SkeletonShape } from '@/components/ui/skeleton-text';
import Stagger from '@/components/ui/stagger';
import {
  Colors,
  Elevation,
  FontWeight,
  IconSize,
  Opacity,
  Radii,
  type RadiusScale,
  Spacing,
  Tracking,
  Type,
} from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTabBarClearance } from '@/contexts/tab-bar-context';
import { useTheme } from '@/contexts/theme-context';
import { parseClockToSeconds, useNowSeconds } from '@/hooks/use-live-period';
import { useSchoolDay } from '@/hooks/use-school-day';
import { useTodayIso } from '@/hooks/use-today-iso';
import { loadStateFor } from '@/lib/load-state';

const scheduleData = require('../../../assets/data/schedule.json');

interface Period {
  id: string;
  period: string;
  start: string;
  end: string;
  duration: string;
}

interface ScheduleData {
  periods: Period[];
  totalSchoolDay: string;
  totalDuration: string;
}

type PeriodState = 'done' | 'active' | 'upcoming';

function withoutMeridiem(timeRange: string) {
  return timeRange.replace(/\s?[AP]M/g, '');
}

const SchedulePage = () => {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const radius = Radii[actualTheme];
  const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);
  const nowSecondsET = useNowSeconds();
  const todayIso = useTodayIso();
  const schoolDay = useSchoolDay(todayIso);
  const { dayLetters, status, isRefreshing, refresh } = useSchoolData();
  const lettersLoadState = loadStateFor(dayLetters !== null, status, isRefreshing);
  const isLettersLoading = schoolDay.kind === 'unknown' && lettersLoadState === 'loading';
  const isLettersFailed = schoolDay.kind === 'unknown' && lettersLoadState === 'failed';
  const isSchoolToday = schoolDay.kind === 'school' || isLettersLoading;
  const collapse = useHeaderCollapse();
  const bottomClearance = { paddingBottom: useTabBarClearance() };

  const retryLetters = () => {
    refresh();
  };

  const schedule = scheduleData as ScheduleData;
  const periods: Period[] = schedule.periods;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <PageHeader title="Schedule" collapse={collapse} />
      <Animated.ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, bottomClearance]}
        onScroll={collapse.onScroll}
        scrollEventThrottle={16}
      >
        <PageLargeTitle title="Schedule" collapse={collapse} />
        <View style={styles.summaryRow}>
          <View style={styles.summaryCol}>
            <Text style={styles.statValue}>{periods.length}</Text>
            <Text style={styles.statLabel}>Periods</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
              {withoutMeridiem(schedule.totalSchoolDay)}
            </Text>
            <Text style={styles.statLabel}>School day</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.statValue}>{schedule.totalDuration}</Text>
            <Text style={styles.statLabel}>In class</Text>
          </View>
        </View>

        {isSchoolToday ? null : (
          <Card elevation="flat" style={styles.dayBanner}>
            <Icon
              name={schoolDay.kind === 'no-school' ? 'sun' : 'help-circle'}
              size={IconSize.md}
              color={colors.primary}
            />
            <Text style={styles.dayBannerText}>
              {schoolDay.kind === 'no-school'
                ? 'No school today'
                : isLettersFailed
                  ? "Couldn't load the schedule"
                  : 'Schedule unknown'}
            </Text>
            {isLettersFailed ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={retryLetters}
                accessibilityRole="button"
                accessibilityLabel="Try loading the schedule again"
                hitSlop={{
                  top: Spacing.md,
                  bottom: Spacing.md,
                  left: Spacing.sm,
                  right: Spacing.sm,
                }}
                style={styles.retryButton}
              >
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            ) : null}
          </Card>
        )}

        <View style={styles.timeline}>
          <Stagger>
            {periods.map((period, index) => {
              const startSeconds = parseClockToSeconds(period.start);
              const endSeconds = parseClockToSeconds(period.end);
              const isValidRange =
                isSchoolToday &&
                startSeconds !== null &&
                endSeconds !== null &&
                endSeconds > startSeconds;
              const isActive =
                isValidRange && nowSecondsET >= startSeconds! && nowSecondsET < endSeconds!;
              const isCompleted = isValidRange && nowSecondsET >= endSeconds!;
              const state: PeriodState = isActive ? 'active' : isCompleted ? 'done' : 'upcoming';
              const progress =
                isValidRange && isActive
                  ? Math.min(
                      1,
                      Math.max(0, (nowSecondsET - startSeconds!) / (endSeconds! - startSeconds!))
                    )
                  : 0;
              const minutesLeft =
                isActive && endSeconds !== null
                  ? Math.max(1, Math.ceil((endSeconds - nowSecondsET) / 60))
                  : 0;

              const isFirst = index === 0;
              const isLast = index === periods.length - 1;
              const segColor = state === 'done' ? styles.segDone : styles.segIdle;

              const segAbove = isFirst ? styles.segHidden : segColor;
              const segBelow = isLast ? styles.segHidden : segColor;
              const railWithDot = (
                <View style={styles.rail}>
                  <View style={[styles.seg, segAbove]} />
                  <View
                    style={[
                      styles.dot,
                      state === 'done' && styles.dotDone,
                      state === 'active' && styles.dotActive,
                      state === 'upcoming' && styles.dotUpcoming,
                    ]}
                  />
                  <View style={[styles.seg, segBelow]} />
                </View>
              );

              return (
                <View key={period.id}>
                  {isActive ? (
                    <View style={styles.row}>
                      {railWithDot}
                      <View style={styles.activeContent}>
                        <View
                          style={styles.activeCard}
                          accessible={isLettersLoading}
                          accessibilityLabel={
                            isLettersLoading ? "Loading today's schedule" : undefined
                          }
                        >
                          {isLettersLoading ? (
                            <SkeletonShape
                              onAccent
                              style={styles.activePill}
                              textStyle={styles.activePillText}
                            >
                              NOW
                            </SkeletonShape>
                          ) : (
                            <View style={styles.activePill}>
                              <Text style={styles.activePillText}>NOW</Text>
                            </View>
                          )}

                          <View style={styles.numeralRow}>
                            {isLettersLoading ? (
                              <SkeletonText
                                onAccent
                                style={[styles.numeral, styles.numeralDigits]}
                                sample={String(minutesLeft)}
                              />
                            ) : (
                              <RollingNumber value={minutesLeft} style={styles.numeral} />
                            )}
                            <LoadableText
                              onAccent
                              isLoading={isLettersLoading}
                              style={styles.numeralLabel}
                            >
                              min left
                            </LoadableText>
                          </View>

                          <View style={styles.metaRow}>
                            <LoadableText
                              onAccent
                              isLoading={isLettersLoading}
                              style={styles.metaName}
                            >
                              {period.period}
                            </LoadableText>
                            <View style={styles.metaDivider} />
                            <LoadableText
                              onAccent
                              isLoading={isLettersLoading}
                              style={styles.metaRange}
                            >
                              {`${period.start} → ${period.end}`}
                            </LoadableText>
                          </View>

                          {isLettersLoading ? (
                            <SkeletonShape onAccent style={styles.track} />
                          ) : (
                            <View style={styles.track}>
                              <View
                                style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]}
                              />
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  ) : (
                    <>
                      <View style={[styles.rail, styles.railAboveItem]}>
                        <View style={[styles.seg, segAbove]} />
                      </View>
                      <View style={styles.row}>
                        {railWithDot}
                        <View style={styles.itemHead}>
                          <Text
                            style={[styles.itemTime, state === 'done' && styles.itemMuted]}
                            numberOfLines={1}
                          >
                            {period.start}
                          </Text>
                          <Text style={[styles.itemName, state === 'done' && styles.itemMuted]}>
                            {period.period}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.row}>
                        <View style={styles.rail}>
                          <View style={[styles.seg, segBelow]} />
                        </View>
                        <View style={styles.itemFooter}>
                          <Text style={styles.itemSub}>
                            {state === 'done' ? 'Done' : period.duration}
                          </Text>
                        </View>
                      </View>
                    </>
                  )}
                </View>
              );
            })}
          </Stagger>
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
};

const NODE_SIZE = 14;
const RAIL_WIDTH = 26;
const TIME_WIDTH = 74;
const ROW_PADDING = Spacing.md + Spacing.sm;

const createStyles = (colors: typeof Colors.light, radius: RadiusScale) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: Spacing.lg,
      gap: Spacing.lg,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: Spacing.lg,
    },
    summaryCol: {
      flex: 1,
      alignItems: 'center',
    },
    summaryDivider: {
      width: 1,
      height: 30,
      backgroundColor: colors.border,
    },
    statValue: {
      ...Type.heading,
      color: colors.text,
    },
    statLabel: {
      ...Type.caption,
      color: colors.mutedText,
      marginTop: Spacing.xs,
    },
    dayBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.md,
    },
    dayBannerText: {
      flex: 1,
      color: colors.text,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.semibold,
    },
    retryButton: {
      paddingVertical: Spacing.xs,
    },
    retryText: {
      color: colors.primary,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
    timeline: {
      marginVertical: -Spacing.sm,
    },
    row: {
      flexDirection: 'row',
      columnGap: Spacing.md,
      alignItems: 'stretch',
    },
    rail: {
      width: RAIL_WIDTH,
      alignItems: 'center',
    },
    railAboveItem: {
      height: ROW_PADDING,
    },
    seg: {
      width: 2,
      flex: 1,
    },
    segHidden: {
      backgroundColor: 'transparent',
    },
    segIdle: {
      backgroundColor: colors.mutedText,
      opacity: Opacity.faint,
    },
    segDone: {
      backgroundColor: colors.mutedText,
      opacity: Opacity.dim,
    },
    dot: {
      width: NODE_SIZE,
      height: NODE_SIZE,
      borderRadius: NODE_SIZE / 2,
      borderWidth: 2,
    },
    dotDone: {
      backgroundColor: colors.mutedText,
      borderColor: colors.mutedText,
    },
    dotActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    dotUpcoming: {
      backgroundColor: colors.background,
      borderColor: colors.mutedText,
    },
    activeContent: {
      flex: 1,
      paddingVertical: ROW_PADDING,
    },
    itemHead: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: Spacing.md,
    },
    itemTime: {
      ...Type.label,
      color: colors.text,
      width: TIME_WIDTH,
    },
    itemName: {
      ...Type.heading,
      color: colors.text,
    },
    itemFooter: {
      flex: 1,
      paddingBottom: ROW_PADDING,
    },
    itemSub: {
      ...Type.caption,
      color: colors.mutedText,
      marginTop: Spacing.xxs,
      marginLeft: TIME_WIDTH + Spacing.md,
    },
    itemMuted: {
      color: colors.mutedText,
    },
    activeCard: {
      backgroundColor: colors.primaryFill,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      paddingVertical: Spacing.lg,
      paddingHorizontal: Spacing.lg,
      gap: Spacing.md,
      ...Elevation.raised,
      shadowColor: colors.shadow,
    },
    activePill: {
      alignSelf: 'flex-start',
      backgroundColor: colors.onPrimarySoft,
      borderRadius: radius.pill,
      paddingVertical: Spacing.xs,
      paddingHorizontal: Spacing.md,
    },
    activePillText: {
      color: colors.primaryText,
      ...Type.caption,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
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
      ...Type.label,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    metaName: {
      color: colors.primaryText,
      ...Type.body,
      fontWeight: FontWeight.bold,
    },
    metaDivider: {
      width: 1,
      height: 13,
      backgroundColor: colors.onPrimaryHairline,
    },
    metaRange: {
      color: colors.onPrimaryMuted,
      ...Type.body,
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
  });

export default SchedulePage;
