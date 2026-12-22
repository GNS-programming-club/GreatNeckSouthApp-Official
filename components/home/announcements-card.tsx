import Feather from '@expo/vector-icons/Feather';
import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import Card from '@/components/ui/card';
import ListMarker from '@/components/ui/list-marker';
import SkeletonText, { ReservedSpace, useSkeletonRows } from '@/components/ui/skeleton-text';
import { useToast } from '@/components/ui/toast';
import { Colors, FontWeight, IconSize, Spacing, Tracking, Type } from '@/constants/theme';
import { useSchoolData } from '@/contexts/school-data-context';
import { useTheme } from '@/contexts/theme-context';
import { loadStateFor } from '@/lib/load-state';
import { formatUpdatedAgo } from '@/lib/school-data';
import { ANNOUNCEMENT_ROWS, ANNOUNCEMENT_SAMPLES, sampleRows } from '@/lib/skeleton-rows';

const COLLAPSED_COUNT = 3;
const COLLAPSED_TEXT_LINES = 3;

export default function AnnouncementsCard() {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { announcements, status, refresh } = useSchoolData();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const loadState = isRetrying ? 'loading' : loadStateFor(announcements !== null, status);
  const toast = useToast();

  const items = announcements?.items ?? [];
  const visibleItems = isExpanded ? items : items.slice(0, COLLAPSED_COUNT);
  const hiddenCount = items.length - COLLAPSED_COUNT;
  const deckUrl = announcements?.deckUrl ?? null;
  const placeholder = useSkeletonRows(
    ANNOUNCEMENT_ROWS,
    loadState === 'ready' && announcements ? items.length : null
  );

  const retryAnnouncements = () => {
    setIsRetrying(true);
    refresh().finally(() => setIsRetrying(false));
  };

  return (
    <Card style={styles.card}>
      <View style={styles.labelRow}>
        <Feather name="message-square" size={IconSize.md} color={colors.primary} />
        <Text style={styles.label}>Announcements</Text>
      </View>

      {loadState === 'loading' && placeholder.rows === 0 ? (
        <SkeletonText
          style={styles.muted}
          sample="No announcements right now"
          accessibilityLabel="Loading announcements"
        />
      ) : loadState === 'loading' ? (
        <View style={styles.list} accessible accessibilityLabel="Loading announcements">
          {sampleRows(placeholder.rows, ANNOUNCEMENT_SAMPLES).map((sample, index) => (
            <View key={index} style={styles.itemRow}>
              <ListMarker style={styles.marker} />
              <View style={styles.itemBody}>
                <SkeletonText
                  style={styles.itemText}
                  numberOfLines={COLLAPSED_TEXT_LINES}
                  sample={sample}
                />
              </View>
            </View>
          ))}
        </View>
      ) : loadState === 'failed' ? (
        <View style={styles.list}>
          <Text style={styles.muted}>Couldn&apos;t load announcements</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={retryAnnouncements}
            accessibilityRole="button"
            accessibilityLabel="Try loading announcements again"
            hitSlop={{ top: Spacing.md, bottom: Spacing.md, left: Spacing.sm, right: Spacing.sm }}
            style={styles.retryButton}
          >
            <Text style={styles.toggle}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : items.length === 0 ? (
        <Text style={styles.muted}>No announcements right now</Text>
      ) : (
        <View style={styles.list}>
          {visibleItems.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <ListMarker style={styles.marker} />
              <View style={styles.itemBody}>
                {item.club ? <Text style={styles.club}>{item.club}</Text> : null}
                {item.title ? <Text style={styles.itemTitle}>{item.title}</Text> : null}
                <Text
                  style={styles.itemText}
                  numberOfLines={isExpanded ? undefined : COLLAPSED_TEXT_LINES}
                >
                  {item.text}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {hiddenCount > 0 ? (
        <TouchableOpacity
          onPress={() => setIsExpanded((value) => !value)}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={styles.toggle}>
            {isExpanded ? 'Show less' : `Show all (${items.length})`}
          </Text>
        </TouchableOpacity>
      ) : loadState === 'loading' && placeholder.overflows ? (
        <ReservedSpace>
          <Text style={styles.toggle}>Show all</Text>
        </ReservedSpace>
      ) : null}

      {announcements ? (
        <View style={styles.footerRow}>
          <Text style={styles.footer}>
            {formatUpdatedAgo(announcements.generatedAt, new Date())}
          </Text>
          {deckUrl ? (
            <TouchableOpacity
              onPress={() =>
                Linking.openURL(deckUrl).catch(() =>
                  toast.show("Couldn't open the deck", 'alert-circle')
                )
              }
              hitSlop={8}
              accessibilityRole="link"
              style={styles.deckLink}
            >
              <Text style={styles.toggle}>Open full deck</Text>
              <Feather name="external-link" size={IconSize.sm} color={colors.primary} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : loadState === 'loading' ? (
        <ReservedSpace>
          <View style={styles.footerRow}>
            <Text style={styles.footer}>Updated just now</Text>
          </View>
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
    itemRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: Spacing.md,
    },
    marker: {
      marginTop: 7,
    },
    itemBody: {
      flex: 1,
      gap: Spacing.xs,
    },
    club: {
      color: colors.primary,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.bold,
      textTransform: 'uppercase',
      letterSpacing: Tracking.uppercase,
    },
    itemTitle: {
      color: colors.text,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.bold,
    },
    itemText: {
      color: colors.text,
      fontSize: Type.body.fontSize,
      fontWeight: Type.body.fontWeight,
    },
    muted: {
      color: colors.mutedText,
      fontSize: Type.body.fontSize,
      fontWeight: FontWeight.semibold,
    },
    toggle: {
      color: colors.primary,
      fontSize: Type.label.fontSize,
      fontWeight: FontWeight.bold,
    },
    retryButton: {
      alignSelf: 'flex-start',
      paddingVertical: Spacing.xs,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: Spacing.md,
    },
    deckLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.xs,
    },
    footer: {
      color: colors.mutedText,
      fontSize: Type.caption.fontSize,
      fontWeight: FontWeight.semibold,
    },
  });
