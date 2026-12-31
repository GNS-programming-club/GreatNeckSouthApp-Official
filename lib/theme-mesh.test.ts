import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contrastRatio, relativeLuminance } from './color.ts';
import { THEME_IDS, THEMES } from './theme-catalog.ts';
import { perceptualDistance, toOklch } from './oklch.ts';
import {
  easedGradientOf,
  gradientImageOf,
  meshColorsFor,
  swatchGradientFor,
  swatchRingColor,
} from './theme-mesh.ts';

test('blends four colors into every theme gradient', () => {
  assert.equal(meshColorsFor(THEMES.light).length, 4);
});

test('tints the light theme gradient with its accent instead of leaving it flat', () => {
  const [, accentGlow] = meshColorsFor(THEMES.light);

  assert.notEqual(accentGlow.toLowerCase(), THEMES.light.palette.background.toLowerCase());
});

test('keeps the accent glow just strong enough that muted text stays readable on it', () => {
  const [, accentGlow] = meshColorsFor(THEMES.light);

  assert.ok(contrastRatio(THEMES.light.palette.mutedText, accentGlow) < 5.2);
});

test('starts a Fjord gradient from the first color of its own backdrop', () => {
  const [base] = meshColorsFor(THEMES.fjord);

  assert.equal(base.toLowerCase(), THEMES.fjord.traits.backdrop?.gradient?.colors[0].toLowerCase());
});

test('paints a light theme swatch from a pale glow down to its full accent', () => {
  const gradient = swatchGradientFor(THEMES.light);

  assert.equal(gradient.deep.toLowerCase(), THEMES.light.palette.primaryFill.toLowerCase());
  assert.ok(relativeLuminance(gradient.glow) > relativeLuminance(gradient.deep));
});

test('paints a dark theme swatch from its bright accent down into shadow', () => {
  const gradient = swatchGradientFor(THEMES.dark);

  assert.equal(gradient.glow.toLowerCase(), THEMES.dark.palette.primary.toLowerCase());
  assert.ok(relativeLuminance(gradient.glow) > relativeLuminance(gradient.deep));
});

test('keeps the Light swatch accent end clearly apart from the white Light screen', () => {
  const gradient = swatchGradientFor(THEMES.light);

  assert.ok(contrastRatio(gradient.deep, THEMES.light.palette.background) >= 3);
});

test('keeps the Dark swatch accent end clearly apart from the Dark screen', () => {
  const gradient = swatchGradientFor(THEMES.dark);

  assert.ok(contrastRatio(gradient.glow, THEMES.dark.palette.background) >= 3);
});

test('spreads every theme swatch across clearly different colours', () => {
  const flatThemes = THEME_IDS.filter((id) => {
    const gradient = swatchGradientFor(THEMES[id]);

    return perceptualDistance(gradient.glow, gradient.deep) < 0.2;
  });

  assert.deepEqual(flatThemes, []);
});

test('spans the Chrome swatch from its silver accent down to its graphite page', () => {
  const gradient = swatchGradientFor(THEMES.chrome);

  assert.equal(gradient.glow, '#D4D9E0');
  assert.ok(toOklch(gradient.deep).lightness < 0.25);
});

test('paints the Light swatch from its white page into its blue accent', () => {
  assert.equal(swatchGradientFor(THEMES.light).glow, '#FFFFFF');
});

test('paints the Cobalt swatch from its cream accent into its blue page', () => {
  assert.equal(toOklch(swatchGradientFor(THEMES.cobalt).deep).hue > 250, true);
});

test('runs a swatch gradient through 13 evenly placed colours from one end to the other', () => {
  const gradient = easedGradientOf('#0A0B0D', '#4287F6');

  assert.equal(gradient.colors.length, 13);
  assert.equal(gradient.colors[0], '#0A0B0D');
  assert.equal(gradient.colors[12], '#4287F6');
  assert.deepEqual(gradient.positions, [
    0,
    1 / 12,
    2 / 12,
    3 / 12,
    4 / 12,
    5 / 12,
    6 / 12,
    7 / 12,
    8 / 12,
    9 / 12,
    10 / 12,
    11 / 12,
    1,
  ]);
});

test('eases a swatch gradient so its ends change more gently than its middle', () => {
  const { colors } = easedGradientOf('#0A0B0D', '#4287F6');

  assert.ok(perceptualDistance(colors[0], colors[1]) < perceptualDistance(colors[6], colors[7]));
});

test('outlines a resting Light swatch firmly enough to stand apart from the white Light screen', () => {
  const ring = swatchRingColor(THEMES.light.palette, false);

  assert.ok(contrastRatio(ring, THEMES.light.palette.background) >= 3);
});

test('rings the applied swatch in the accent', () => {
  assert.equal(swatchRingColor(THEMES.light.palette, true), THEMES.light.palette.primary);
});

test('blends a faint cream into a vivid blue without a jump at the cream end', () => {
  const { colors } = easedGradientOf('#141A8C', '#F3E7CC');

  assert.ok(perceptualDistance(colors[11], colors[12]) < perceptualDistance(colors[5], colors[6]));
});

test('a swatch gradient runs from the bottom-left corner to the top-right corner', () => {
  const gradient = { colors: ['#000000', '#888888', '#FFFFFF'], positions: [0, 0.5, 1] };

  assert.equal(
    gradientImageOf(gradient),
    'linear-gradient(45deg, #000000 0%, #888888 50%, #FFFFFF 100%)'
  );
});
