import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { toCalendarEvents, type CalendarEvent, type CalendarSource } from './calendar.ts';
import { parseIcs } from './ics.ts';
import { closureDates, countLetters, lettersFromCalendar } from './letters-from-calendar.ts';

function allDayEvent(
  title: string,
  source: CalendarSource,
  start: string,
  end: string = start
): CalendarEvent {
  return { id: `${title}-${start}`, title, source, allDay: true, start, end, location: null };
}

function realFeedEvents(fileName: string, source: CalendarSource): CalendarEvent[] {
  const text = readFileSync(join(import.meta.dirname, 'fixtures', fileName), 'utf8');

  return toCalendarEvents(parseIcs(text).events, source, new Date('2026-11-25T17:00:00Z'));
}

test('alternates letters on weekdays after the anchor', () => {
  const letters = countLetters({ date: '2026-12-03', letter: 'A' }, new Set(), '2026-12-08');
  assert.deepEqual(letters, {
    '2026-12-04': 'B',
    '2026-12-07': 'A',
    '2026-12-08': 'B',
  });
});

test('skips a closed weekday without spending a letter on it', () => {
  const letters = countLetters(
    { date: '2026-12-03', letter: 'A' },
    new Set(['2026-12-04']),
    '2026-12-07'
  );
  assert.deepEqual(letters, { '2026-12-07': 'B' });
});

test('treats every day of a multi-day district closure as closed', () => {
  const closures = closureDates([
    allDayEvent('SCHOOLS CLOSED - Winter Break', 'district', '2027-02-15', '2027-02-19'),
  ]);
  assert.deepEqual(
    [...closures],
    ['2027-02-15', '2027-02-16', '2027-02-17', '2027-02-18', '2027-02-19']
  );
});

test('treats a district no-school day as closed', () => {
  const closures = closureDates([allDayEvent('No School', 'district', '2027-03-09')]);
  assert.equal(closures.has('2027-03-09'), true);
});

test('ignores a closure title on a timed district event', () => {
  const closures = closureDates([
    { ...allDayEvent('SCHOOLS CLOSED', 'district', '2027-03-09'), allDay: false },
  ]);
  assert.equal(closures.size, 0);
});

test('treats Memorial Day from the holiday feed as closed', () => {
  const closures = closureDates([allDayEvent('Memorial Day', 'holiday', '2027-05-31')]);
  assert.equal(closures.has('2027-05-31'), true);
});

test('treats Labor Day from the holiday feed as closed', () => {
  const closures = closureDates([allDayEvent('Labor Day', 'holiday', '2027-09-06')]);
  assert.equal(closures.has('2027-09-06'), true);
});

test('keeps a holiday-feed observance that is a school day open', () => {
  const closures = closureDates([allDayEvent("St. Patrick's Day", 'holiday', '2027-03-17')]);
  assert.equal(closures.size, 0);
});

test('continues the count from the latest known letter on or before the run date', () => {
  const result = lettersFromCalendar(
    { '2026-12-17': 'A', '2026-12-18': 'B', '2026-12-21': 'B' },
    [allDayEvent('HS Last Day of Classes', 'district', '2027-06-14')],
    '2026-12-20'
  );
  assert.equal(result.kind, 'continued');
  assert.equal(result.kind === 'continued' && result.letters['2026-12-21'], 'A');
});

test('keeps known letters up to the anchor unchanged', () => {
  const result = lettersFromCalendar(
    { '2026-12-17': 'B', '2026-12-18': 'B' },
    [allDayEvent('HS Last Day of Classes', 'district', '2027-06-14')],
    '2026-12-20'
  );
  assert.equal(result.kind === 'continued' && result.letters['2026-12-17'], 'B');
});

test('stops the count at the high school last day of classes', () => {
  const result = lettersFromCalendar(
    { '2027-06-10': 'A' },
    [allDayEvent('HS Last Day of Classes', 'district', '2027-06-14')],
    '2027-06-10'
  );
  assert.deepEqual(result.kind === 'continued' && Object.keys(result.letters), [
    '2027-06-10',
    '2027-06-11',
    '2027-06-14',
  ]);
});

test('ignores an elementary last day when choosing where the count stops', () => {
  const result = lettersFromCalendar(
    { '2027-06-10': 'A' },
    [
      allDayEvent('Elementary Last Day of Classes', 'district', '2027-06-11'),
      allDayEvent('Last Day of Classes', 'school', '2027-06-14'),
    ],
    '2027-06-10'
  );
  assert.equal(result.kind === 'continued' && result.letters['2027-06-14'], 'A');
});

test('stops the count at June 30 when the calendar has no last day of classes', () => {
  const result = lettersFromCalendar({ '2027-06-28': 'A' }, [], '2027-06-28');
  assert.deepEqual(result.kind === 'continued' && Object.keys(result.letters), [
    '2027-06-28',
    '2027-06-29',
    '2027-06-30',
  ]);
});

test('starts a new school year with A on the first day of school in September', () => {
  const result = lettersFromCalendar(
    { '2027-06-14': 'B' },
    [allDayEvent('First Day of School', 'district', '2027-09-08')],
    '2027-08-20'
  );
  assert.equal(result.kind, 'new-school-year');
  assert.equal(result.kind === 'new-school-year' && result.letters['2027-09-08'], 'A');
  assert.equal(result.kind === 'new-school-year' && result.letters['2027-09-09'], 'B');
});

test('reports which date the new school year was counted from', () => {
  const result = lettersFromCalendar(
    { '2027-06-14': 'B' },
    [allDayEvent('Schools Open', 'district', '2027-09-08')],
    '2027-08-20'
  );
  assert.equal(result.kind === 'new-school-year' && result.firstDay, '2027-09-08');
});

test('ignores the first day of fall when looking for the first day of school', () => {
  const result = lettersFromCalendar(
    { '2027-06-14': 'B' },
    [allDayEvent('First Day of Fall', 'holiday', '2027-09-23')],
    '2027-08-20'
  );
  assert.deepEqual(result, { kind: 'missing-school-year', schoolYear: '2027-28' });
});

test('leaves the summer between school years without letters', () => {
  const result = lettersFromCalendar(
    { '2027-06-14': 'B' },
    [allDayEvent('Classes Begin', 'district', '2027-09-08')],
    '2027-08-20'
  );
  assert.equal(result.kind === 'new-school-year' && result.letters['2027-08-23'], undefined);
});

test('reports a missing school year when no earlier letter exists to count from', () => {
  const result = lettersFromCalendar(null, [], '2026-12-20');
  assert.deepEqual(result, { kind: 'missing-school-year', schoolYear: '2026-27' });
});

test('adds nothing after the last day of classes while the school year has not ended', () => {
  const result = lettersFromCalendar(
    { '2027-06-14': 'B' },
    [allDayEvent('HS Last Day of Classes', 'district', '2027-06-14')],
    '2027-06-22'
  );
  assert.deepEqual(result, { kind: 'continued', letters: { '2027-06-14': 'B' } });
});

test('reproduces the published letters from the real district and holiday feeds', () => {
  const events = [
    ...realFeedEvents('district-feed-2026-12-20.ics', 'district'),
    ...realFeedEvents('holiday-feed-2026-12-20.ics', 'holiday'),
  ];
  const result = lettersFromCalendar({ '2026-11-25': 'A' }, events, '2026-11-25');
  const letters = result.kind === 'continued' ? result.letters : {};
  assert.equal(Object.keys(letters).length, 114);
  assert.equal(letters['2026-11-26'], undefined);
  assert.equal(letters['2026-11-30'], 'B');
  assert.equal(letters['2026-12-21'], 'A');
  assert.equal(letters['2026-12-24'], undefined);
  assert.equal(letters['2027-03-09'], undefined);
  assert.equal(letters['2027-05-31'], undefined);
  assert.equal(letters['2027-06-01'], 'A');
  assert.equal(letters['2027-06-14'], 'B');
  assert.equal(letters['2027-06-15'], undefined);
});
