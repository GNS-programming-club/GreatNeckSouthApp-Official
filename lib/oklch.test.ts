import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromOklch, mixOklch, perceptualDistance, toOklch } from './oklch.ts';

test('converts a colour to OKLCH and back without drifting', () => {
  assert.equal(fromOklch(toOklch('#3366CC')), '#3366CC');
});

test('gives white full lightness and no colourfulness', () => {
  const white = toOklch('#FFFFFF');

  assert.ok(Math.abs(white.lightness - 1) < 0.001);
  assert.ok(white.chroma < 0.001);
});

test('measures black against white as the widest lightness gap', () => {
  assert.ok(Math.abs(perceptualDistance('#000000', '#FFFFFF') - 1) < 0.001);
});

test('measures a colour against itself as no difference', () => {
  assert.equal(perceptualDistance('#3366CC', '#3366CC'), 0);
});

test('pulls a colour too vivid for a screen back into a displayable one', () => {
  assert.match(fromOklch({ lightness: 0.8, chroma: 0.5, hue: 140 }), /^#[0-9A-F]{6}$/);
});

test('blends yellow into blue through colour instead of a grey middle', () => {
  assert.ok(toOklch(mixOklch('#FFFF00', '#0000FF', 0.5)).chroma > 0.1);
});

test('starts and ends a blend exactly on its two colours', () => {
  assert.equal(mixOklch('#FFFF00', '#0000FF', 0), '#FFFF00');
  assert.equal(mixOklch('#FFFF00', '#0000FF', 1), '#0000FF');
});
