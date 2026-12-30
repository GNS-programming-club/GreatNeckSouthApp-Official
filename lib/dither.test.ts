import assert from 'node:assert/strict';
import { test } from 'node:test';

import { litDitherCells } from './dither.ts';

const isLit = (cells: { column: number; row: number }[], column: number, row: number) =>
  cells.some((cell) => cell.column === column && cell.row === row);

test('lights the top-right corner, where the dithered swatch is brightest', () => {
  assert.ok(isLit(litDitherCells(14), 13, 0));
});

test('leaves the bottom-left corner dark, where the dithered swatch is deepest', () => {
  assert.ok(!isLit(litDitherCells(14), 0, 13));
});

test('lights roughly half of the swatch so both colours show', () => {
  const litShare = litDitherCells(14).length / (14 * 14);

  assert.ok(litShare > 0.4 && litShare < 0.6);
});
