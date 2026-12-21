import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { getMenuItemsForDay, getParsedMenuForMonth } from '@/api/daily-menu';
import Card from '@/components/ui/card';
import Section from '@/components/ui/section';
import Shimmer from '@/components/ui/shimmer';
import ListMarker from '@/components/ui/list-marker';
import { Colors, FontWeight, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/contexts/theme-context';
import { useTodayIso } from '@/hooks/use-today-iso';

const MAX_ITEMS = 4;

export function useTodayLunch() {
  const todayIso = useTodayIso();
  const [items, setItems] = useState<string[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadLunch = async () => {
      const [year, month, day] = todayIso.split('-').map(Number);

      setItems(null);
      setHasError(false);

      try {
        const parsedMenu = await getParsedMenuForMonth(year, month);

        if (cancelled) return;

        if (!parsedMenu || parsedMenu.month !== month || parsedMenu.year !== year) {
          setItems([]);
          setHasError(false);

          return;
        }

        setItems(getMenuItemsForDay(parsedMenu, day));
        setHasError(false);
      } catch {
        if (cancelled) return;

        setHasError(true);
      }
    };

    loadLunch();

    return () => {
      cancelled = true;
    };
  }, [todayIso, retryCount]);

  const retry = useCallback(() => setRetryCount((count) => count + 1), []);

  return { items, hasError, retry };
}

export default function TodayLunchCard() {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();

  const { items, hasError, retry } = useTodayLunch();

  const visibleItems = items ? items.slice(0, MAX_ITEMS) : [];

  return (
    <Card style={styles.card}>
      <Section title="Today's lunch">
        {hasError ? (
          <View style={styles.list}>
            <Text style={styles.muted}>Menu unavailable</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={retry}
              accessibilityRole="button"
              hitSlop={{ top: Spacing.lg, bottom: Spacing.lg, left: Spacing.sm, right: Spacing.sm }}
            >
              <Text style={styles.link}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : items === null ? (
          <View style={styles.list} accessible accessibilityLabel="Loading lunch">
            <Shimmer style={styles.skeletonWide} />
            <Shimmer style={styles.skeletonMid} />
            <Shimmer style={styles.skeletonNarrow} />
          </View>
        ) : visibleItems.length === 0 ? (
          <Text style={styles.muted}>No lunch posted</Text>
        ) : (
          <View style={styles.list}>
            {visibleItems.map((name, index) => (
              <View key={`${name}-${index}`} style={styles.row}>
                <ListMarker />
                <Text style={styles.itemText}>{name}</Text>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity activeOpacity={0.7} onPress={() => router.push('/calendar')}>
          <Text style={styles.link}>See calendar</Text>
        </TouchableOpacity>
      </Section>
    </Card>
  );
}

const createStyles = (colors: (typeof Colors)['light']) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderCurve: 'continuous',
    },
    muted: {
      color: colors.mutedText,
      fontSize: Type.body.fontSize,
      fontWeight: Type.body.fontWeight,
    },
    list: {
      gap: Spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
    },
    itemText: {
      flex: 1,
      color: colors.text,
      fontSize: Type.body.fontSize,
      fontWeight: Type.body.fontWeight,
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
    link: {
      marginTop: Spacing.xs,
      color: colors.mutedText,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
  });
