import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CalendarEvent } from './school-data.ts';
import { nextOpenSchoolDay, nextSchoolDayLabel, resolveSchoolDay } from './school-day.ts';

function allDayEvent(title: string, start: string, end: string = start): CalendarEvent {
  return { id: title, title, source: 'district', location: null, allDay: true, start, end };
}

test('a lettered day with no closure is a school day with its letter', () => {
  assert.deepEqual(resolveSchoolDay('2026-12-21', { kind: 'school', letter: 'A' }, []), {
    kind: 'school',
    letter: 'A',
  });
});

test('a day the letters mark as no school stays no school', () => {
  assert.deepEqual(resolveSchoolDay('2026-12-24', { kind: 'no-school' }, []), {
    kind: 'no-school',
  });
});

test('an unknown weekday with a SCHOOLS CLOSED event is no school', () => {
  const events = [allDayEvent('SCHOOLS CLOSED', '2027-01-18')];

  assert.deepEqual(resolveSchoolDay('2027-01-18', { kind: 'unknown' }, events), {
    kind: 'no-school',
  });
});

test('closure titles match regardless of letter case', () => {
  const events = [allDayEvent('Schools Closed - Holiday Recess', '2026-12-28')];

  assert.deepEqual(resolveSchoolDay('2026-12-28', { kind: 'unknown' }, events), {
    kind: 'no-school',
  });
});

test('a no school event closes an unknown weekday', () => {
  const events = [allDayEvent('No School - Snow Day', '2027-01-20')];

  assert.deepEqual(resolveSchoolDay('2027-01-20', { kind: 'unknown' }, events), {
    kind: 'no-school',
  });
});

test('a closure event overrides a lettered day', () => {
  const events = [allDayEvent('SCHOOLS CLOSED - Emergency', '2027-01-20')];

  assert.deepEqual(resolveSchoolDay('2027-01-20', { kind: 'school', letter: 'B' }, events), {
    kind: 'no-school',
  });
});

test('a multi-day closure covers the days in the middle of it', () => {
  const events = [allDayEvent('SCHOOLS CLOSED - Winter Break', '2027-02-15', '2027-02-19')];

  assert.deepEqual(resolveSchoolDay('2027-02-17', { kind: 'unknown' }, events), {
    kind: 'no-school',
  });
});

test('a closure on another date leaves an unknown weekday unknown', () => {
  const events = [allDayEvent('SCHOOLS CLOSED', '2027-01-18')];

  assert.deepEqual(resolveSchoolDay('2027-01-19', { kind: 'unknown' }, events), {
    kind: 'unknown',
  });
});

test('a timed event that mentions closed does not close the day', () => {
  const events: CalendarEvent[] = [
    {
      id: 'pool',
      title: 'Pool closed',
      source: 'school',
      location: null,
      allDay: false,
      start: '2027-01-20T15:00:00-05:00',
      end: '2027-01-20T17:00:00-05:00',
    },
  ];

  assert.deepEqual(resolveSchoolDay('2027-01-20', { kind: 'unknown' }, events), {
    kind: 'unknown',
  });
});

test('a closure meant only for elementary students does not close the high school', () => {
  const events = [allDayEvent('Elementary Schools Closed', '2027-01-20')];

  assert.deepEqual(resolveSchoolDay('2027-01-20', { kind: 'school', letter: 'A' }, events), {
    kind: 'school',
    letter: 'A',
  });
});

test('an all-day Main Office Closed event leaves a lettered day open', () => {
  const events = [allDayEvent('Main Office Closed', '2027-01-20')];

  assert.deepEqual(resolveSchoolDay('2027-01-20', { kind: 'school', letter: 'A' }, events), {
    kind: 'school',
    letter: 'A',
  });
});

test('a SCHOOLS CLOSED - Holiday Recess event closes a lettered day', () => {
  const events = [allDayEvent('SCHOOLS CLOSED - Holiday Recess', '2026-12-28')];

  assert.deepEqual(resolveSchoolDay('2026-12-28', { kind: 'school', letter: 'A' }, events), {
    kind: 'no-school',
  });
});

test('a SCHOOLS CLOSED FOR STUDENTS event closes a lettered day', () => {
  const events = [allDayEvent('SCHOOLS CLOSED FOR STUDENTS', '2027-03-12')];

  assert.deepEqual(resolveSchoolDay('2027-03-12', { kind: 'school', letter: 'B' }, events), {
    kind: 'no-school',
  });
});

test('a bare SCHOOLS CLOSED event closes a lettered day', () => {
  const events = [allDayEvent('SCHOOLS CLOSED', '2027-01-18')];

  assert.deepEqual(resolveSchoolDay('2027-01-18', { kind: 'school', letter: 'A' }, events), {
    kind: 'no-school',
  });
});

test('the next open school day skips a lettered day that a closure cancels', () => {
  const letters = { '2027-01-15': 'A', '2027-01-19': 'B', '2027-01-20': 'A' } as const;
  const events = [allDayEvent('SCHOOLS CLOSED - Snow Day', '2027-01-19')];

  assert.deepEqual(nextOpenSchoolDay('2027-01-15', letters, events), {
    date: '2027-01-20',
    letter: 'A',
  });
});

test('the next open school day is the next lettered day when nothing closes it', () => {
  const letters = { '2027-01-15': 'A', '2027-01-19': 'B' } as const;

  assert.deepEqual(nextOpenSchoolDay('2027-01-15', letters, []), {
    date: '2027-01-19',
    letter: 'B',
  });
});

test('there is no next open school day when every later lettered day is closed', () => {
  const letters = { '2027-01-15': 'A', '2027-01-19': 'B' } as const;
  const events = [allDayEvent('SCHOOLS CLOSED', '2027-01-19')];

  assert.equal(nextOpenSchoolDay('2027-01-15', letters, events), null);
});

test('there is no next open school day without published letters', () => {
  assert.equal(nextOpenSchoolDay('2027-01-15', null, []), null);
});

test('an unknown Saturday is no school', () => {
  assert.deepEqual(resolveSchoolDay('2027-06-19', { kind: 'unknown' }, []), {
    kind: 'no-school',
  });
});

test('an unknown Sunday is no school', () => {
  assert.deepEqual(resolveSchoolDay('2027-06-20', { kind: 'unknown' }, []), {
    kind: 'no-school',
  });
});

test('an unknown weekday with no closure stays unknown', () => {
  assert.deepEqual(resolveSchoolDay('2027-06-15', { kind: 'unknown' }, []), {
    kind: 'unknown',
  });
});

test('there is no next school day label when no next school day is known', () => {
  assert.equal(nextSchoolDayLabel('2027-06-14', null), null);
});

test('the next school day label names only the weekday when it is three days away', () => {
  assert.equal(
    nextSchoolDayLabel('2026-12-18', { date: '2026-12-21', letter: 'A' }),
    'Next: A day, Mon'
  );
});

test('the next school day label adds the date when it is four days away', () => {
  assert.equal(
    nextSchoolDayLabel('2026-12-17', { date: '2026-12-21', letter: 'B' }),
    'Next: B day, Mon, Dec 21'
  );
});

test('the next school day label adds the date across winter break', () => {
  assert.equal(
    nextSchoolDayLabel('2026-12-23', { date: '2027-01-04', letter: 'A' }),
    'Next: A day, Mon, Jan 4'
  );
});
