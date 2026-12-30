import { Canvas, LinearGradient, Path, Rect, Skia, vec } from '@shopify/react-native-skia';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Colors, FontWeight, LineHeight, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/contexts/theme-context';
import { centeredIndexAt } from '@/lib/dial-index';
import { litDitherCells } from '@/lib/dither';
import { tickSelection } from '@/lib/haptics';
import { THEME_IDS, THEMES, type ThemeId } from '@/lib/theme-catalog';
import { drawsPixelIcons } from '@/lib/pixel-icons';
import {
  easedGradientOf,
  type SmoothGradient,
  type SwatchGradient,
  swatchGradientFor,
  swatchRingColor,
} from '@/lib/theme-mesh';
import type { ThemeMode } from '@/lib/theme-modes';

type ThemeOption = {
  mode: ThemeMode;
  title: string;
  subtitle: string;
};

const THEME_OPTIONS: ThemeOption[] = [
  { mode: 'auto', title: 'Auto', subtitle: 'Match your device setting' },
  ...THEME_IDS.map((id) => ({ mode: id, title: THEMES[id].title, subtitle: THEMES[id].subtitle })),
];

const SWATCH_GRADIENTS = Object.fromEntries(
  THEME_IDS.map((id) => [id, swatchGradientFor(THEMES[id])])
) as Record<ThemeId, SwatchGradient>;

const AUTO_SWATCH_GRADIENT = easedGradientOf(
  SWATCH_GRADIENTS.dark.deep,
  SWATCH_GRADIENTS.light.deep,
  SWATCH_GRADIENTS.light.glow
);
const THEME_SWATCH_GRADIENTS = Object.fromEntries(
  THEME_IDS.map((id) => [id, easedGradientOf(SWATCH_GRADIENTS[id].deep, SWATCH_GRADIENTS[id].glow)])
) as Record<ThemeId, SmoothGradient>;
const DITHER_CELL_SIZE = 4;

const VISIBLE_ITEMS = 4;
const DIAL_HEIGHT_IN_ITEMS = 1.7;
const SWATCH_INSET = Spacing.sm;
const NEIGHBOR_STEPS = [-2, -1, 0, 1, 2];
const OPACITY_BY_STEP = [0.45, 0.8, 1, 0.8, 0.45];
const SCALE_BY_STEP = [0.55, 0.85, 1.15, 0.85, 0.55];
const APPLIED_RING_WIDTH = 2;
const RESTING_VELOCITY = 0.05;

function indexOfMode(mode: ThemeMode) {
  return Math.max(
    THEME_OPTIONS.findIndex((option) => option.mode === mode),
    0
  );
}

type ThemeDialProps = {
  gutter: number;
  isOnWelcomeGlow?: boolean;
};

export default function ThemeDial({ gutter, isOnWelcomeGlow = false }: ThemeDialProps) {
  const { actualTheme, themeMode, setThemeMode } = useTheme();
  const colors = Colors[actualTheme];
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const itemWidth = width / VISIBLE_ITEMS;
  const reduceMotion = useReducedMotion();
  const listRef = useAnimatedRef<Animated.ScrollView>();
  const requestedModeRef = useRef(themeMode);
  const [initialIndex] = useState(() => indexOfMode(themeMode));
  const [centeredIndex, setCenteredIndex] = useState(initialIndex);
  const contentOffset = useSharedValue(initialIndex * itemWidth);
  const lastCenteredIndex = useSharedValue(initialIndex);
  const optionCount = THEME_OPTIONS.length;
  const centeredOption = THEME_OPTIONS[centeredIndex];

  const applyOptionAt = (index: number) => {
    const { mode } = THEME_OPTIONS[index];

    if (mode === requestedModeRef.current) {
      return;
    }

    requestedModeRef.current = mode;
    setThemeMode(mode);
  };

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      contentOffset.value = event.contentOffset.x;
      const index = centeredIndexAt(event.contentOffset.x, itemWidth, optionCount);

      if (index !== lastCenteredIndex.value) {
        lastCenteredIndex.value = index;
        scheduleOnRN(setCenteredIndex, index);
        scheduleOnRN(tickSelection);
      }
    },
    onEndDrag: (event) => {
      if (Math.abs(event.velocity?.x ?? 0) < RESTING_VELOCITY) {
        scheduleOnRN(applyOptionAt, centeredIndexAt(event.contentOffset.x, itemWidth, optionCount));
      }
    },
    onMomentumEnd: (event) => {
      scheduleOnRN(applyOptionAt, centeredIndexAt(event.contentOffset.x, itemWidth, optionCount));
    },
  });

  const handleOptionPress = (index: number) => {
    listRef.current?.scrollTo({ x: index * itemWidth, animated: !reduceMotion });
    applyOptionAt(index);
  };

  return (
    <View style={styles.container}>
      <View style={{ marginHorizontal: -gutter }}>
        <Animated.ScrollView
          ref={listRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={itemWidth}
          decelerationRate="fast"
          contentOffset={{ x: initialIndex * itemWidth, y: 0 }}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          style={{ height: itemWidth * DIAL_HEIGHT_IN_ITEMS }}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: (width - itemWidth) / 2 },
          ]}
        >
          {THEME_OPTIONS.map((option, index) => (
            <DialItem
              key={option.mode}
              option={option}
              index={index}
              itemWidth={itemWidth}
              contentOffset={contentOffset}
              isApplied={option.mode === themeMode}
              ringColor={swatchRingColor(colors, option.mode === themeMode)}
              onPress={() => handleOptionPress(index)}
            />
          ))}
        </Animated.ScrollView>
      </View>
      <View style={styles.caption} accessibilityLiveRegion="polite">
        <Text style={styles.captionTitle}>{centeredOption.title}</Text>
        <Text style={[styles.captionSubtitle, isOnWelcomeGlow && { color: colors.text }]}>
          {centeredOption.subtitle}
        </Text>
      </View>
    </View>
  );
}

type DialItemProps = {
  option: ThemeOption;
  index: number;
  itemWidth: number;
  contentOffset: SharedValue<number>;
  isApplied: boolean;
  ringColor: string;
  onPress: () => void;
};

function DialItem({
  option,
  index,
  itemWidth,
  contentOffset,
  isApplied,
  ringColor,
  onPress,
}: DialItemProps) {
  const swatchSize = itemWidth - SWATCH_INSET * 2;

  const arcStyle = useAnimatedStyle(() => {
    const inputRange = NEIGHBOR_STEPS.map((step) => (index + step) * itemWidth);
    const liftByStep = NEIGHBOR_STEPS.map((step) => (Math.abs(step) * itemWidth) / 4);

    return {
      opacity: interpolate(contentOffset.value, inputRange, OPACITY_BY_STEP, Extrapolation.CLAMP),
      transform: [
        {
          translateY: interpolate(contentOffset.value, inputRange, liftByStep, Extrapolation.CLAMP),
        },
        {
          scale: interpolate(contentOffset.value, inputRange, SCALE_BY_STEP, Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[{ width: itemWidth, height: itemWidth, padding: SWATCH_INSET }, arcStyle]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${option.title} theme`}
        accessibilityState={{ selected: isApplied }}
        onPress={onPress}
        style={[
          dialStyles.ring,
          {
            width: swatchSize,
            height: swatchSize,
            borderRadius: swatchSize / 2,
            borderColor: ringColor,
            borderWidth: isApplied ? APPLIED_RING_WIDTH : 1,
          },
        ]}
      >
        <Swatch mode={option.mode} size={swatchSize} />
      </Pressable>
    </Animated.View>
  );
}

function Swatch({ mode, size }: { mode: ThemeMode; size: number }) {
  if (mode === 'auto') {
    return <SmoothSwatch gradient={AUTO_SWATCH_GRADIENT} size={size} />;
  }

  if (drawsPixelIcons(mode)) {
    return <DitheredSwatch gradient={SWATCH_GRADIENTS[mode]} size={size} />;
  }

  return <SmoothSwatch gradient={THEME_SWATCH_GRADIENTS[mode]} size={size} />;
}

function SmoothSwatch({ gradient, size }: { gradient: SmoothGradient; size: number }) {
  return (
    <Canvas style={{ width: size, height: size }}>
      <Rect x={0} y={0} width={size} height={size}>
        <LinearGradient
          start={vec(0, size)}
          end={vec(size, 0)}
          colors={gradient.colors}
          positions={gradient.positions}
        />
      </Rect>
    </Canvas>
  );
}

function DitheredSwatch({ gradient, size }: { gradient: SwatchGradient; size: number }) {
  const cellsPerSide = Math.ceil(size / DITHER_CELL_SIZE);
  const litPath = useMemo(() => {
    const builder = Skia.PathBuilder.Make();

    litDitherCells(cellsPerSide).forEach((cell) => {
      builder.addRect(
        Skia.XYWHRect(
          cell.column * DITHER_CELL_SIZE,
          cell.row * DITHER_CELL_SIZE,
          DITHER_CELL_SIZE,
          DITHER_CELL_SIZE
        )
      );
    });

    return builder.detach();
  }, [cellsPerSide]);

  return (
    <Canvas style={{ width: size, height: size }}>
      <Rect x={0} y={0} width={size} height={size} color={gradient.deep} />
      <Path path={litPath} color={gradient.glow} />
    </Canvas>
  );
}

const dialStyles = StyleSheet.create({
  ring: {
    overflow: 'hidden',
  },
});

const createStyles = (colors: (typeof Colors)['light']) =>
  StyleSheet.create({
    container: {
      gap: Spacing.sm,
    },
    listContent: {
      alignItems: 'center',
    },
    caption: {
      alignItems: 'center',
      gap: Spacing.xs,
    },
    captionTitle: {
      ...Type.heading,
      color: colors.text,
    },
    captionSubtitle: {
      ...Type.label,
      fontWeight: FontWeight.medium,
      lineHeight: LineHeight.compact,
      color: colors.mutedText,
      textAlign: 'center',
    },
  });
