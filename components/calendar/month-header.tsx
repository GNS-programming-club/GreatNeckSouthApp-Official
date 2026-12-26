import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import Icon from '@/components/ui/icon';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/contexts/theme-context';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MINIMUM_TAP_SIZE = 44;

type MonthHeaderProps = {
  month?: { toString: (format: string) => string };
  addMonth?: (count: number) => void;
};

export default function MonthHeader({ month, addMonth }: MonthHeaderProps) {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => addMonth?.(-1)}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          style={styles.arrow}
        >
          <Icon name="chevron-left" size={22} color={colors.primary} />
        </TouchableOpacity>

        <Text allowFontScaling={false} accessibilityRole="header" style={styles.monthText}>
          {month?.toString('MMMM yyyy')}
        </Text>

        <TouchableOpacity
          onPress={() => addMonth?.(1)}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={styles.arrow}
        >
          <Icon name="chevron-right" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <View
        style={styles.week}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {WEEKDAY_NAMES.map((name) => (
          <Text key={name} allowFontScaling={false} numberOfLines={1} style={styles.dayHeader}>
            {name}
          </Text>
        ))}
      </View>
    </View>
  );
}

const createStyles = (colors: (typeof Colors)['light']) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: Spacing.xs,
      marginTop: Spacing.xs,
    },
    arrow: {
      width: MINIMUM_TAP_SIZE,
      height: MINIMUM_TAP_SIZE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthText: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '700',
      paddingHorizontal: Spacing.sm,
    },
    week: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginTop: Spacing.sm,
    },
    dayHeader: {
      width: 32,
      marginTop: Spacing.xxs,
      marginBottom: Spacing.sm,
      textAlign: 'center',
      color: colors.mutedText,
      fontSize: 12,
      fontWeight: '700',
    },
  });
