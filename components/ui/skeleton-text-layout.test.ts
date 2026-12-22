import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lineBars, splitTextStyle } from './skeleton-text-layout.ts';

test('moves flex sizing to the slot so the placeholder keeps the text place in a row', () => {
  assert.equal(splitTextStyle({ flex: 1, fontSize: 15 }).slot.flex, 1);
});

test('keeps flex off the text so it cannot collapse inside the slot', () => {
  assert.equal(splitTextStyle({ flex: 1, fontSize: 15 }).text.flex, undefined);
});

test('moves a fixed width to the slot', () => {
  assert.equal(splitTextStyle({ width: 64, fontSize: 12 }).slot.width, 64);
});

test('moves margins to the slot', () => {
  assert.equal(splitTextStyle({ marginTop: 2, fontSize: 12 }).slot.marginTop, 2);
});

test('keeps margins off the text so they are not applied twice', () => {
  assert.equal(splitTextStyle({ marginTop: 2, fontSize: 12 }).text.marginTop, undefined);
});

test('keeps the font size on the text', () => {
  assert.equal(splitTextStyle({ flex: 1, fontSize: 15 }).text.fontSize, 15);
});

test('keeps the line height on the text', () => {
  assert.equal(splitTextStyle({ fontSize: 56, lineHeight: 58 }).text.lineHeight, 58);
});

test('keeps uppercase transforms on the text', () => {
  assert.equal(
    splitTextStyle({ fontSize: 12, textTransform: 'uppercase' }).text.textTransform,
    'uppercase'
  );
});

test('keeps the font size off the slot', () => {
  assert.equal('fontSize' in splitTextStyle({ flex: 1, fontSize: 15 }).slot, false);
});

test('draws a bar as wide as the laid-out line', () => {
  const lines = [{ x: 0, y: 0, width: 120, height: 20 }];

  assert.equal(lineBars(lines, 1, 15)[0].width, 120);
});

test('draws one bar per laid-out line', () => {
  const lines = [
    { x: 0, y: 0, width: 220, height: 20 },
    { x: 0, y: 20, width: 80, height: 20 },
  ];

  assert.equal(lineBars(lines, 3, 15).length, 2);
});

test('starts each bar where its line starts', () => {
  const lines = [{ x: 30, y: 0, width: 40, height: 20 }];

  assert.equal(lineBars(lines, 1, 15)[0].left, 30);
});

test('makes each bar as tall as the font', () => {
  const lines = [{ x: 0, y: 0, width: 120, height: 20 }];

  assert.equal(lineBars(lines, 1, 15)[0].height, 15);
});

test('centres the bar inside a line taller than the font', () => {
  const lines = [{ x: 0, y: 20, width: 120, height: 20 }];

  assert.equal(lineBars(lines, 1, 15)[0].top, 22.5);
});

test('never draws a bar taller than its line', () => {
  const lines = [{ x: 0, y: 0, width: 120, height: 10 }];

  assert.equal(lineBars(lines, 1, 15)[0].height, 10);
});

test('uses the platform default font size when the style sets none', () => {
  const lines = [{ x: 0, y: 0, width: 120, height: 20 }];

  assert.equal(lineBars(lines, 1, undefined)[0].height, 14);
});

test('drops lines past the line limit', () => {
  const lines = [
    { x: 0, y: 0, width: 220, height: 20 },
    { x: 0, y: 20, width: 220, height: 20 },
    { x: 0, y: 40, width: 90, height: 20 },
  ];

  assert.equal(lineBars(lines, 2, 15).length, 2);
});

test('skips lines with no visible width', () => {
  const lines = [{ x: 0, y: 0, width: 0, height: 20 }];

  assert.equal(lineBars(lines, 1, 15).length, 0);
});
