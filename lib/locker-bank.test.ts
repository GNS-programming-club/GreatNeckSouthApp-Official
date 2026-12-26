import assert from 'node:assert/strict';
import { test } from 'node:test';

import { doorPaths, doorTarget, LOCKERS, lockerAt, projectPoint } from './locker-bank.ts';

test('at rest only locker five stands ajar', () => {
  assert.equal(doorTarget(5, 0, 90), 22);
  assert.equal(doorTarget(1, 0, 90), 0);
});

test('opening a locker shuts the one that stood ajar', () => {
  assert.equal(doorTarget(3, 3, 90), 90);
  assert.equal(doorTarget(5, 3, 90), 0);
});

test('a tap on the top-left door finds locker one', () => {
  const point = projectPoint(15, 27.4, 66);

  assert.equal(lockerAt(point.x, point.y), 1);
});

test('a tap on the bottom-right door finds locker twelve', () => {
  const point = projectPoint(135, 27.4, 28);

  assert.equal(lockerAt(point.x, point.y), 12);
});

test('a tap off the bank finds no locker', () => {
  assert.equal(lockerAt(5, 5), 0);
});

test('a shut door shows its outside, with the latch cup', () => {
  assert.notEqual(doorPaths(LOCKERS[0], 0).cup, '');
});

test('the bank holds twelve lockers', () => {
  assert.equal(LOCKERS.length, 12);
});
