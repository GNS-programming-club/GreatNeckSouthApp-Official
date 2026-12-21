import assert from 'node:assert/strict';
import { test } from 'node:test';

import { greetingFor } from './greeting.ts';

process.env.TZ = 'Asia/Tokyo';

test('just before noon in New York is morning', () => {
  assert.equal(greetingFor(new Date('2026-12-21T16:59:59Z')), 'Good morning!');
});

test('noon in New York is afternoon', () => {
  assert.equal(greetingFor(new Date('2026-12-21T17:00:00Z')), 'Good afternoon!');
});

test('just before six in the evening in New York is afternoon', () => {
  assert.equal(greetingFor(new Date('2026-12-21T22:59:59Z')), 'Good afternoon!');
});

test('six in the evening in New York is evening', () => {
  assert.equal(greetingFor(new Date('2026-12-21T23:00:00Z')), 'Good evening!');
});

test('late evening in New York stays evening after the UTC date rolls over', () => {
  assert.equal(greetingFor(new Date('2026-12-22T03:30:00Z')), 'Good evening!');
});

test('just after midnight in New York is morning', () => {
  assert.equal(greetingFor(new Date('2026-12-22T05:01:00Z')), 'Good morning!');
});

test('the greeting follows New York time when the device is in another zone', () => {
  assert.equal(greetingFor(new Date('2026-07-01T00:30:00Z')), 'Good evening!');
});
