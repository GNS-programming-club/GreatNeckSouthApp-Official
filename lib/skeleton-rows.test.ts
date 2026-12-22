import assert from 'node:assert/strict';
import { test } from 'node:test';

import { placeholderRows, sampleRows } from './skeleton-rows.ts';

const EVENTS = { storageKey: 'test.events', fallback: 2, maximum: 6 };
const ANNOUNCEMENTS = { storageKey: 'test.announcements', fallback: 5, maximum: 3 };

test('draws the default row count when no count was remembered', () => {
  assert.equal(placeholderRows(null, EVENTS).rows, 2);
});

test('draws as many rows as the last real list had', () => {
  assert.equal(placeholderRows('4', EVENTS).rows, 4);
});

test('draws no rows when the last real list was empty', () => {
  assert.equal(placeholderRows('0', EVENTS).rows, 0);
});

test('caps rows at the most the card ever shows', () => {
  assert.equal(placeholderRows('9', EVENTS).rows, 6);
});

test('reports overflow when the last real list was longer than the card shows', () => {
  assert.equal(placeholderRows('9', EVENTS).overflows, true);
});

test('reports no overflow when the last real list fit the card', () => {
  assert.equal(placeholderRows('6', EVENTS).overflows, false);
});

test('reports overflow when the default list is longer than the card shows', () => {
  assert.equal(placeholderRows(null, ANNOUNCEMENTS).overflows, true);
});

test('falls back to the default when the remembered count is not a number', () => {
  assert.equal(placeholderRows('lots', EVENTS).rows, 2);
});

test('falls back to the default when the remembered count is negative', () => {
  assert.equal(placeholderRows('-3', EVENTS).rows, 2);
});

test('falls back to the default when the remembered count is fractional', () => {
  assert.equal(placeholderRows('2.5', EVENTS).rows, 2);
});

test('falls back to the default when the remembered count is blank', () => {
  assert.equal(placeholderRows('', EVENTS).rows, 2);
});

test('takes one sample per placeholder row', () => {
  assert.deepEqual(sampleRows(2, ['Garden Salad', 'Beef Burger', 'Fresh Fruit Cup']), [
    'Garden Salad',
    'Beef Burger',
  ]);
});

test('reuses samples from the start when there are more rows than samples', () => {
  assert.deepEqual(sampleRows(3, ['Garden Salad', 'Beef Burger']), [
    'Garden Salad',
    'Beef Burger',
    'Garden Salad',
  ]);
});

test('takes no samples when there are no placeholder rows', () => {
  assert.deepEqual(sampleRows(0, ['Garden Salad']), []);
});
