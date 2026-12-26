import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  eventsOnDate,
  formatEventTime,
  holidaysOnDate,
  isForHighSchool,
  lastCheckedNotice,
  nextEventAfter,
  parseAnnouncementsFile,
  parseCalendarFile,
  schoolDataRetryDelay,
  type CalendarEvent,
} from './school-data.ts';

function event(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: overrides.title ?? 'event',
    title: 'Chess Club Tournament',
    source: 'school',
    allDay: true,
    start: '2030-09-03',
    end: '2030-09-03',
    location: null,
    ...overrides,
  };
}

test('accepts a well-formed calendar file', () => {
  const file = { generatedAt: 'x', events: [event({})] };
  assert.deepEqual(parseCalendarFile(file), file);
});

test('rejects a calendar file whose events are malformed', () => {
  assert.equal(parseCalendarFile({ generatedAt: 'x', events: [{ title: 'No dates' }] }), null);
  assert.equal(parseCalendarFile(null), null);
});

test('accepts a well-formed announcements file', () => {
  const file = {
    generatedAt: 'x',
    deckUrl: 'https://docs.google.com/presentation/d/abc',
    items: [{ id: 'a1', title: 'Photos', text: 'Yearbook photos Friday', club: 'Kite Club' }],
  };
  assert.deepEqual(parseAnnouncementsFile(file), file);
});

test('fills in an empty title, club and deck address for a file published before they existed', () => {
  const file = { generatedAt: 'x', items: [{ id: 'a1', text: 'Yearbook photos Friday' }] };
  assert.deepEqual(parseAnnouncementsFile(file), {
    generatedAt: 'x',
    deckUrl: null,
    items: [{ id: 'a1', title: null, text: 'Yearbook photos Friday', club: null }],
  });
});

test('drops a deck address that is not an https Google Slides link', () => {
  const items = [{ id: 'a1', title: null, text: 'Yearbook photos Friday', club: null }];
  assert.equal(
    parseAnnouncementsFile({ generatedAt: 'x', deckUrl: 'tel:5551234', items })?.deckUrl,
    null
  );
  assert.equal(
    parseAnnouncementsFile({
      generatedAt: 'x',
      deckUrl: 'http://docs.google.com/presentation/d/abc',
      items,
    })?.deckUrl,
    null
  );
  assert.equal(
    parseAnnouncementsFile({
      generatedAt: 'x',
      deckUrl: 'https://docs.google.com.evil.example/deck',
      items,
    })?.deckUrl,
    null
  );
  assert.equal(
    parseAnnouncementsFile({ generatedAt: 'x', deckUrl: 'not a url', items })?.deckUrl,
    null
  );
});

test('keeps the deck address the publisher writes for the Slides presenter view', () => {
  const deckUrl =
    'https://docs.google.com/presentation/d/1SUIhXFy_Sl0eaCF-TgDycv273qTtNZpgEAQQbZ_k7Cg/present';
  assert.equal(parseAnnouncementsFile({ generatedAt: 'x', deckUrl, items: [] })?.deckUrl, deckUrl);
});

test('drops a Google address that is not a Slides presentation', () => {
  assert.equal(
    parseAnnouncementsFile({
      generatedAt: 'x',
      deckUrl: 'https://docs.google.com/url?q=https://evil.example',
      items: [],
    })?.deckUrl,
    null
  );
});

test('drops a Slides address whose deck id is missing', () => {
  assert.equal(
    parseAnnouncementsFile({
      generatedAt: 'x',
      deckUrl: 'https://docs.google.com/presentation/d/',
      items: [],
    })?.deckUrl,
    null
  );
});

test('rejects a calendar file with an event whose start is not a date', () => {
  assert.equal(parseCalendarFile({ generatedAt: 'x', events: [event({ start: 'soon' })] }), null);
});

test('rejects a calendar file with an event whose end is an impossible date', () => {
  assert.equal(
    parseCalendarFile({ generatedAt: 'x', events: [event({ end: '2030-13-45' })] }),
    null
  );
});

test('rejects a calendar file with an event on a day the month does not have', () => {
  assert.equal(
    parseCalendarFile({ generatedAt: 'x', events: [event({ start: '2030-02-30' })] }),
    null
  );
});

test('accepts a timed event written with a UTC offset', () => {
  const concert = event({
    allDay: false,
    start: '2030-09-03T19:00:00-04:00',
    end: '2030-09-03T21:00:00-04:00',
  });
  assert.deepEqual(parseCalendarFile({ generatedAt: 'x', events: [concert] })?.events, [concert]);
});

test('shortens an event title longer than 300 characters', () => {
  const file = parseCalendarFile({
    generatedAt: 'x',
    events: [event({ title: 'a'.repeat(5000) })],
  });
  assert.equal(file?.events[0].title.length, 300);
});

test('shortens an event location longer than 200 characters', () => {
  const file = parseCalendarFile({
    generatedAt: 'x',
    events: [event({ location: 'b'.repeat(5000) })],
  });
  assert.equal(file?.events[0].location?.length, 200);
});

test('keeps at most 2000 calendar events', () => {
  const events = Array.from({ length: 2500 }, () => event({}));
  assert.equal(parseCalendarFile({ generatedAt: 'x', events })?.events.length, 2000);
});

test('shortens announcement text longer than 2000 characters', () => {
  const file = parseAnnouncementsFile({
    generatedAt: 'x',
    items: [{ id: 'a1', text: 'c'.repeat(9000) }],
  });
  assert.equal(file?.items[0].text.length, 2000);
});

test('shortens an announcement title longer than 300 characters', () => {
  const file = parseAnnouncementsFile({
    generatedAt: 'x',
    items: [{ id: 'a1', title: 'd'.repeat(9000), text: 'Hi' }],
  });
  assert.equal(file?.items[0].title?.length, 300);
});

test('shortens an announcement club name longer than 200 characters', () => {
  const file = parseAnnouncementsFile({
    generatedAt: 'x',
    items: [{ id: 'a1', club: 'e'.repeat(9000), text: 'Hi' }],
  });
  assert.equal(file?.items[0].club?.length, 200);
});

test('keeps at most 100 announcements', () => {
  const items = Array.from({ length: 150 }, () => ({ id: 'a1', text: 'Hi' }));
  assert.equal(parseAnnouncementsFile({ generatedAt: 'x', items })?.items.length, 100);
});

test('marks a shortened text with an ellipsis', () => {
  const file = parseAnnouncementsFile({
    generatedAt: 'x',
    items: [{ id: 'a1', text: 'c'.repeat(9000) }],
  });
  assert.equal(file?.items[0].text.endsWith('…'), true);
});

test('waits 30 seconds before the first retry of a failed school data fetch', () => {
  assert.equal(schoolDataRetryDelay(1), 30_000);
});

test('waits 2 minutes before the second retry of a failed school data fetch', () => {
  assert.equal(schoolDataRetryDelay(2), 120_000);
});

test('waits at most 5 minutes between retries of a failed school data fetch', () => {
  assert.equal(schoolDataRetryDelay(3), 300_000);
  assert.equal(schoolDataRetryDelay(40), 300_000);
});

test('rejects an announcements file whose item title is not text', () => {
  assert.equal(
    parseAnnouncementsFile({ generatedAt: 'x', items: [{ id: 'a1', title: 7, text: 'Hi' }] }),
    null
  );
});

test('rejects an announcements file whose items lack text', () => {
  assert.equal(parseAnnouncementsFile({ generatedAt: 'x', items: [{ id: 'a1' }] }), null);
});

test('shows a multi-day event on a day in the middle of its range', () => {
  const fair = event({ title: 'Science Fair', start: '2030-09-03', end: '2030-09-05' });
  assert.deepEqual(eventsOnDate([fair], '2030-09-04'), [fair]);
});

test('shows an overnight event on both days it touches', () => {
  const lockIn = event({
    title: 'Robotics Lock-In',
    allDay: false,
    start: '2030-09-03T21:00:00-04:00',
    end: '2030-09-04T02:00:00-04:00',
  });
  assert.deepEqual(eventsOnDate([lockIn], '2030-09-03'), [lockIn]);
  assert.deepEqual(eventsOnDate([lockIn], '2030-09-04'), [lockIn]);
});

test('leaves a timed event that ends at midnight off the next day', () => {
  const dance = event({
    allDay: false,
    start: '2030-09-03T20:00:00-04:00',
    end: '2030-09-04T00:00:00-04:00',
  });
  assert.deepEqual(eventsOnDate([dance], '2030-09-04'), []);
});

test('hides district events meant only for younger students', () => {
  assert.equal(
    isForHighSchool(event({ source: 'district', title: 'Gr. K-5 Early Dismissal' })),
    false
  );
  assert.equal(
    isForHighSchool(event({ source: 'district', title: 'MS Spring Sports Begin' })),
    false
  );
  assert.equal(isForHighSchool(event({ source: 'district', title: 'Pre-K Open House' })), false);
  assert.equal(
    isForHighSchool(event({ source: 'district', title: 'HS Spring Sports Begin' })),
    true
  );
});

test('lists closures and holidays as holidays, not events', () => {
  const closure = event({ source: 'district', title: 'SCHOOLS CLOSED - Autumn Recess' });
  const holiday = event({ source: 'holiday', title: 'Harvest Day' });
  const concert = event({ title: 'Band Concert' });
  assert.deepEqual(eventsOnDate([closure, holiday, concert], '2030-09-03'), [concert]);
  assert.deepEqual(holidaysOnDate([closure, holiday, concert], '2030-09-03'), [closure, holiday]);
});

test('finds the next visible event after a date', () => {
  const today = event({ title: 'Today Event', start: '2030-09-03', end: '2030-09-03' });
  const younger = event({
    source: 'district',
    title: 'Gr. K-5 Picnic',
    start: '2030-09-04',
    end: '2030-09-04',
  });
  const later = event({ title: 'Later Event', start: '2030-09-05', end: '2030-09-05' });
  assert.equal(nextEventAfter([today, younger, later], '2030-09-03'), later);
});

test('says nothing when the data was checked under three hours ago', () => {
  const checkedAt = new Date(2030, 8, 3, 9, 1).getTime();

  assert.equal(lastCheckedNotice(checkedAt, new Date(2030, 8, 3, 12, 0)), null);
});

test('says nothing when the data has never been checked', () => {
  assert.equal(lastCheckedNotice(null, new Date(2030, 8, 3, 12, 0)), null);
});

test('gives the time when the last check was earlier today', () => {
  const checkedAt = new Date(2030, 8, 3, 9, 0).getTime();

  assert.equal(
    lastCheckedNotice(checkedAt, new Date(2030, 8, 3, 12, 0)),
    'Last checked today at 9:00 AM'
  );
});

test('says yesterday when the last check was the day before', () => {
  const checkedAt = new Date(2030, 8, 2, 21, 40).getTime();

  assert.equal(
    lastCheckedNotice(checkedAt, new Date(2030, 8, 3, 7, 30)),
    'Last checked yesterday at 9:40 PM'
  );
});

test('gives the date when the last check was days ago', () => {
  const checkedAt = new Date(2030, 7, 28, 0, 5).getTime();

  assert.equal(
    lastCheckedNotice(checkedAt, new Date(2030, 8, 3, 12, 0)),
    'Last checked Aug 28 at 12:05 AM'
  );
});

test('adds the year when the last check was in another year', () => {
  const checkedAt = new Date(2029, 11, 20, 15, 30).getTime();

  assert.equal(
    lastCheckedNotice(checkedAt, new Date(2030, 0, 6, 8, 0)),
    'Last checked Dec 20, 2029 at 3:30 PM'
  );
});

test('labels an event by its start time on a 12-hour clock', () => {
  assert.equal(
    formatEventTime(event({ allDay: false, start: '2030-09-03T19:05:00-04:00' })),
    '7:05 PM'
  );
  assert.equal(
    formatEventTime(event({ allDay: false, start: '2030-09-03T00:30:00-04:00' })),
    '12:30 AM'
  );
  assert.equal(formatEventTime(event({})), 'All day');
});
