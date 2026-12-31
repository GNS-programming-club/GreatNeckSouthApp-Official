import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  glideDuration,
  glidePosition,
  glideVelocity,
  isVisiblyGliding,
  softenFlick,
} from './map-glide.ts';

const roomToGlide = { min: -2000, max: 2000 };

test('a flick starts from where the finger let go', () => {
  assert.equal(glidePosition({ start: 40, velocity: 1000, ...roomToGlide }, 0), 40);
});

test('a flick first moves at the speed of the finger', () => {
  const afterOneMillisecond = glidePosition({ start: 0, velocity: 1000, ...roomToGlide }, 1);

  assert.ok(Math.abs(afterOneMillisecond - 1) < 0.01);
});

test('a flick at 1000 points a second glides about 200 points, well short of an iOS list', () => {
  const axis = { start: 0, velocity: 1000, ...roomToGlide };

  assert.ok(Math.abs(glidePosition(axis, glideDuration(axis)) - 199.5) < 1);
});

test('letting go without speed leaves the map where it is', () => {
  const axis = { start: 40, velocity: 0, ...roomToGlide };

  assert.equal(glideDuration(axis), 0);
  assert.equal(glidePosition(axis, 500), 40);
});

test('a hard flick passes the edge by less than 100 points', () => {
  const axis = { start: 0, velocity: 3000, min: -500, max: 100 };
  const furthest = Math.max(
    ...Array.from({ length: 200 }, (_, index) => glidePosition(axis, index * 10))
  );

  assert.ok(furthest > 110);
  assert.ok(furthest < 200);
});

test('a hard flick comes to rest on the edge', () => {
  const axis = { start: 0, velocity: 3000, min: -500, max: 100 };

  assert.ok(Math.abs(glidePosition(axis, glideDuration(axis)) - 100) < 0.5);
});

test('the map keeps its speed as it crosses the edge', () => {
  const axis = { start: 99, velocity: 1000, min: -500, max: 100 };
  const justAfterCrossing = glidePosition(axis, 2);

  assert.ok(justAfterCrossing > 100.9);
});

test('a map held past its top edge springs back to that edge', () => {
  const axis = { start: 180, velocity: 0, min: -500, max: 100 };

  assert.equal(glidePosition(axis, 0), 180);
  assert.ok(Math.abs(glidePosition(axis, glideDuration(axis)) - 100) < 0.5);
});

test('a map held past its bottom edge springs back to that edge', () => {
  const axis = { start: -580, velocity: 0, min: -500, max: 100 };

  assert.ok(Math.abs(glidePosition(axis, glideDuration(axis)) + 500) < 0.5);
});

test('a flick back inward from past the edge glides on instead of stopping at the edge', () => {
  const axis = { start: 120, velocity: -400, min: -500, max: 100 };

  assert.ok(Math.abs(glidePosition(axis, glideDuration(axis)) - 40.2) < 1);
});

test('a map with no room to move returns to its place after a flick', () => {
  const axis = { start: 0, velocity: 2000, min: 0, max: 0 };

  assert.ok(glidePosition(axis, 80) > 20);
  assert.ok(Math.abs(glidePosition(axis, glideDuration(axis))) < 0.5);
});

test('a flick has lost half its speed by the time it is halfway', () => {
  const axis = { start: 0, velocity: 1000, ...roomToGlide };

  assert.ok(Math.abs(glideVelocity(axis, 138) - 500) < 5);
});

test('a glide picked up partway through carries on along the same path', () => {
  const axis = { start: 0, velocity: 1000, ...roomToGlide };
  const pickedUp = {
    ...axis,
    start: glidePosition(axis, 100),
    velocity: glideVelocity(axis, 100),
  };

  assert.ok(Math.abs(glidePosition(pickedUp, 150) - glidePosition(axis, 250)) < 1);
});

test('a map in the middle of a flick is visibly gliding', () => {
  assert.equal(isVisiblyGliding({ start: 0, velocity: 1000, ...roomToGlide }, 200), true);
});

test('a flick that has all but stopped no longer counts as gliding', () => {
  const axis = { start: 0, velocity: 1000, ...roomToGlide };

  assert.equal(isVisiblyGliding(axis, glideDuration(axis) - 200), false);
});

test('a map that has settled back on its edge no longer counts as gliding', () => {
  const axis = { start: 180, velocity: 0, min: -500, max: 100 };

  assert.equal(isVisiblyGliding(axis, 700), false);
});

test('a gentle flick keeps the full speed of the finger', () => {
  assert.deepEqual(softenFlick({ x: 600, y: -800 }), { x: 600, y: -800 });
});

test('a hard flick keeps only half of its speed above 1000 points a second', () => {
  assert.deepEqual(softenFlick({ x: 0, y: -3000 }), { x: 0, y: -2000 });
});

test('a softened diagonal flick still heads the same way', () => {
  assert.deepEqual(softenFlick({ x: 1800, y: 2400 }), { x: 1200, y: 1600 });
});

test('letting go without moving stays still', () => {
  assert.deepEqual(softenFlick({ x: 0, y: 0 }), { x: 0, y: 0 });
});
