import { composite, contrastRatio, mix, toHex } from './color.ts';
import { mixOklch, perceptualDistance, toOklch } from './oklch.ts';
import type { Palette, ThemeDefinition } from './theme-catalog.ts';

export type MeshColors = [string, string, string, string];

const READABLE_CONTRAST = 4.5;
const MAXIMUM_ACCENT_SHARE = 0.7;
const ACCENT_SHARE_STEP = 0.02;
const SOFT_GLOW_RATIO = 0.5;

type ReadabilityCheck = (color: string, palette: Palette) => boolean;

function meetsContrast(pairs: string[][], minimum: number) {
  return pairs.every(
    ([foreground, background]) => contrastRatio(foreground, background) >= minimum
  );
}

const isReadableOnScreen: ReadabilityCheck = (color, palette) => {
  const tintedChip = toHex(composite(palette.accentSoft, color));

  return meetsContrast(
    [
      [palette.text, color],
      [palette.mutedText, color],
      [palette.primary, color],
      [palette.primary, tintedChip],
    ],
    READABLE_CONTRAST
  );
};

function strongestReadableShare(base: string, palette: Palette, isReadable: ReadabilityCheck) {
  for (let share = MAXIMUM_ACCENT_SHARE; share > 0; share -= ACCENT_SHARE_STEP) {
    if (isReadable(mix(base, palette.primaryFill, share), palette)) {
      return share;
    }
  }

  return 0;
}

function canvasEndsOf({ palette, traits }: ThemeDefinition) {
  const solidStops = (traits.backdrop?.gradient?.colors ?? []).map((color) =>
    toHex(composite(color, palette.background))
  );

  return {
    base: solidStops[0] ?? palette.background,
    counterpart:
      solidStops[solidStops.length - 1] ?? toHex(composite(palette.surface, palette.background)),
  };
}

export type SwatchGradient = { glow: string; deep: string };

const SWATCH_GRADIENT_STOPS = 13;

function shownColorsOf({ palette, traits }: ThemeDefinition) {
  const solid = (color: string) => toHex(composite(color, palette.background));

  return [
    palette.background,
    palette.surface,
    palette.surfaceAlt,
    palette.primary,
    palette.primaryFill,
    ...(traits.backdrop?.gradient?.colors ?? []),
    ...(traits.metalRim ?? []),
  ].map(solid);
}

function farthestFrom(candidates: string[], anchors: string[]) {
  const nearestAnchorDistance = (color: string) =>
    Math.min(...anchors.map((anchor) => perceptualDistance(color, anchor)));

  return candidates.reduce((farthest, color) =>
    nearestAnchorDistance(color) > nearestAnchorDistance(farthest) ? color : farthest
  );
}

export function swatchGradientFor(theme: ThemeDefinition): SwatchGradient {
  const { palette, traits } = theme;
  const accent = traits.isDark ? palette.primary : palette.primaryFill;
  const shownColors = shownColorsOf(theme);
  const partner = farthestFrom(shownColors, [accent]);
  const [glow, deep] =
    toOklch(accent).lightness >= toOklch(partner).lightness ? [accent, partner] : [partner, accent];
  return { glow, deep };
}

export type SmoothGradient = { colors: string[]; positions: number[] };

function easeInOut(progress: number) {
  return progress * progress * (3 - 2 * progress);
}

export function easedGradientOf(...anchors: string[]): SmoothGradient {
  const positions = Array.from(
    { length: SWATCH_GRADIENT_STOPS },
    (_, index) => index / (SWATCH_GRADIENT_STOPS - 1)
  );
  const colors = positions.map((position) => {
    const reach = easeInOut(position) * (anchors.length - 1);
    const segment = Math.min(Math.floor(reach), anchors.length - 2);

    return mixOklch(anchors[segment], anchors[segment + 1], reach - segment);
  });

  return { colors, positions };
}

export function gradientImageOf({ colors, positions }: SmoothGradient) {
  const stops = colors.map((color, index) => `${color} ${positions[index] * 100}%`);

  return `linear-gradient(45deg, ${stops.join(', ')})`;
}

function softMeshColors(theme: ThemeDefinition, isReadable: ReadabilityCheck): MeshColors {
  const { palette } = theme;
  const { base, counterpart } = canvasEndsOf(theme);
  const accentShare = strongestReadableShare(base, palette, isReadable);
  const softShare = strongestReadableShare(counterpart, palette, isReadable) * SOFT_GLOW_RATIO;

  return [
    base,
    mix(base, palette.primaryFill, accentShare),
    counterpart,
    mix(counterpart, palette.primaryFill, softShare),
  ];
}

export function meshColorsFor(theme: ThemeDefinition): MeshColors {
  return softMeshColors(theme, isReadableOnScreen);
}

export function swatchRingColor(palette: Palette, isApplied: boolean) {
  return isApplied ? palette.primary : palette.mutedText;
}
