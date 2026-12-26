import assert from 'node:assert/strict';
import { test } from 'node:test';

import { weekDayLabel } from './week-day-label.ts';

test('a school day reads its date and letter day', () => {
  assert.equal(
    weekDayLabel({
      dateLabel: 'Monday, December 21',
      letter: 'A',
      isToday: false,
      isLoading: false,
    }),
    'Monday, December 21, A day'
  );
});

test('today is said first', () => {
  assert.equal(
    weekDayLabel({
      dateLabel: 'Tuesday, December 22',
      letter: 'B',
      isToday: true,
      isLoading: false,
    }),
    'Today, Tuesday, December 22, B day'
  );
});

test('a day off reads as no school', () => {
  assert.equal(
    weekDayLabel({
      dateLabel: 'Friday, December 25',
      letter: 'Off',
      isToday: false,
      isLoading: false,
    }),
    'Friday, December 25, no school'
  );
});

test('a weekend day reads only its date', () => {
  assert.equal(
    weekDayLabel({
      dateLabel: 'Saturday, December 26',
      letter: ' ',
      isToday: false,
      isLoading: false,
    }),
    'Saturday, December 26'
  );
});

test('a day whose letter is still loading says so', () => {
  assert.equal(
    weekDayLabel({
      dateLabel: 'Monday, December 21',
      letter: null,
      isToday: false,
      isLoading: true,
    }),
    'Monday, December 21, day letter loading'
  );
});

test('a day whose letter could not be found says it is unknown', () => {
  assert.equal(
    weekDayLabel({
      dateLabel: 'Monday, December 21',
      letter: null,
      isToday: false,
      isLoading: false,
    }),
    'Monday, December 21, day letter unknown'
  );
});
