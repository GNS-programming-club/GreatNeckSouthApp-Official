import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
  type TextLayoutEvent,
} from 'react-native';

import Shimmer from '@/components/ui/shimmer';
import { lineBars, splitTextStyle, type BarBox } from '@/components/ui/skeleton-text-layout';
import { placeholderRows, type PlaceholderRows, type SkeletonList } from '@/lib/skeleton-rows';

type SkeletonTextProps = {
  style: StyleProp<TextStyle>;
  sample: string;
  numberOfLines?: number;
  onAccent?: boolean;
  accessibilityLabel?: string;
};

export default function SkeletonText({
  style,
  sample,
  numberOfLines = 1,
  onAccent = false,
  accessibilityLabel,
}: SkeletonTextProps) {
  const { slot, text } = splitTextStyle(StyleSheet.flatten(style) ?? {});
  const [bars, setBars] = useState<BarBox[]>([]);

  const drawBarsOverLines = (event: TextLayoutEvent) =>
    setBars(lineBars(event.nativeEvent.lines, numberOfLines, text.fontSize));

  return (
    <View
      style={slot}
      pointerEvents="none"
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={accessibilityLabel === undefined}
      importantForAccessibility={accessibilityLabel === undefined ? 'no-hide-descendants' : 'yes'}
    >
      <Text
        accessible={false}
        importantForAccessibility="no"
        numberOfLines={numberOfLines}
        onTextLayout={drawBarsOverLines}
        style={[text, styles.invisible]}
      >
        {sample}
      </Text>
      {bars.map((bar, index) => (
        <Shimmer key={index} onAccent={onAccent} style={[styles.bar, bar]} />
      ))}
    </View>
  );
}

type SkeletonShapeProps = {
  style: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  onAccent?: boolean;
  children?: React.ReactNode;
};

export function SkeletonShape({
  style,
  textStyle,
  onAccent = false,
  children,
}: SkeletonShapeProps) {
  return (
    <Shimmer onAccent={onAccent} style={style}>
      {children === undefined ? null : (
        <Text style={[textStyle, styles.invisible]}>{children}</Text>
      )}
    </Shimmer>
  );
}

type LoadableTextProps = {
  isLoading: boolean;
  style: StyleProp<TextStyle>;
  children: string;
  numberOfLines?: number;
  onAccent?: boolean;
};

export function LoadableText({
  isLoading,
  style,
  children,
  numberOfLines,
  onAccent = false,
}: LoadableTextProps) {
  if (isLoading) {
    return (
      <SkeletonText
        style={style}
        sample={children}
        numberOfLines={numberOfLines}
        onAccent={onAccent}
      />
    );
  }

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function ReservedSpace({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={styles.invisible}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}
    </View>
  );
}

const rememberedCounts = new Map<string, string>();

export function useSkeletonRows(list: SkeletonList, realCount: number | null): PlaceholderRows {
  const { storageKey } = list;
  const [stored, setStored] = useState(() => rememberedCounts.get(storageKey) ?? null);
  const latestCount = realCount === null ? null : String(realCount);

  if (latestCount !== null && latestCount !== stored) {
    setStored(latestCount);
  }

  useEffect(() => {
    if (rememberedCounts.has(storageKey)) {
      return;
    }

    AsyncStorage.getItem(storageKey)
      .then((value) => {
        if (value === null || rememberedCounts.has(storageKey)) {
          return;
        }

        rememberedCounts.set(storageKey, value);
        setStored(value);
      })
      .catch(() => undefined);
  }, [storageKey]);

  useEffect(() => {
    if (realCount === null) {
      return;
    }

    const value = String(realCount);

    if (rememberedCounts.get(storageKey) === value) {
      return;
    }

    rememberedCounts.set(storageKey, value);
    AsyncStorage.setItem(storageKey, value).catch(() => undefined);
  }, [storageKey, realCount]);

  return placeholderRows(stored, list);
}

const styles = StyleSheet.create({
  invisible: {
    opacity: 0,
  },
  bar: {
    position: 'absolute',
  },
});
