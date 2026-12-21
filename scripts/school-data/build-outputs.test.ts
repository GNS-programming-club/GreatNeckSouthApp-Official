import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  buildOutputs,
  hasContentChanged,
  type DayLettersFile,
  type FetchedSources,
  type PreviousFiles,
  type SchedulePdfText,
  type SourceStatus,
  type StatusFile,
} from './build-outputs.ts';
import type { CalendarEvent, CalendarSource } from './calendar.ts';

const now = new Date('2026-10-01T00:00:00Z');
const earlyInTheSchoolYear = new Date('2030-10-01T16:00:00Z');
const afterTheSchoolYearEnds = new Date('2031-02-01T16:00:00Z');
const beforeTheNextSchoolYear = new Date('2031-08-25T16:00:00Z');

function allOk(): FetchedSources {
  const calendar = readFileSync(
    join(import.meta.dirname, 'fixtures', 'example-calendar.ics'),
    'utf8'
  );

  return {
    school: { ok: true, text: calendar },
    holiday: { ok: true, text: calendar },
    district: { ok: true, text: calendar },
    announcements: {
      ok: true,
      slides: [
        { title: null, paragraphs: ['Kite Flying Club meets Tuesday.'] },
        { title: null, paragraphs: ['Bake sale today!'] },
      ],
    },
    announcementsDeckUrl: 'https://example.com/deck',
    clubNames: ['Kite Flying Club'],
    schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(120) }],
  };
}

const RED_FILL = 'rgb(94%, 0%, 0%)';
const BLUE_FILL = 'rgb(20%, 20%, 100%)';

function schoolYearPdf(
  letteredDayCount: number,
  blueDayCount = 0,
  startYear = 2030
): SchedulePdfText {
  const words = [
    `<word xMin="40" yMin="20" xMax="80" yMax="27">09/01/${startYear}</word>`,
    '<word xMin="90" yMin="20" xMax="120" yMax="27">through</word>',
    `<word xMin="130" yMin="20" xMax="170" yMax="27">06/30/${startYear + 1}</word>`,
  ];
  const cells: string[] = [];
  const months = ['September', 'October', 'November', 'December', 'January'];

  months.forEach((month, monthIndex) => {
    const top = 100 + monthIndex * 200;
    words.push(`<word xMin="100" yMin="${top}" xMax="140" yMax="${top + 7}">${month}</word>`);

    for (let day = 1; day <= 28 && monthIndex * 28 + day <= letteredDayCount; day++) {
      const left = 60 + ((day - 1) % 7) * 24;
      const rowTop = top + 20 + Math.floor((day - 1) / 7) * 14;
      words.push(
        `<word xMin="${left + 4}" yMin="${rowTop + 2}" xMax="${left + 13}" yMax="${rowTop + 9}">${day}</word>`
      );
      const fill = monthIndex * 28 + day <= blueDayCount ? BLUE_FILL : RED_FILL;
      cells.push(
        `<path fill="${fill}" d="M ${left} ${rowTop} L ${left + 20} ${rowTop} L ${left + 20} ${rowTop + 12} L ${left} ${rowTop + 12} Z"/>`
      );
    }
  });

  return { ok: true, wordBoxes: words.join('\n'), drawing: cells.join('\n') };
}

function previousEvent(id: string, source: CalendarSource): CalendarEvent {
  return {
    id,
    title: 'Previous event',
    source,
    allDay: true,
    start: '2026-10-05',
    end: '2026-10-05',
    location: null,
  };
}

function previousCalendar(event: CalendarEvent): PreviousFiles {
  return {
    calendar: { generatedAt: 'earlier', events: [event] },
    announcements: null,
    dayLetters: null,
    status: null,
  };
}

function noPrevious(): PreviousFiles {
  return { calendar: null, announcements: null, dayLetters: null, status: null };
}

function previousLettersFrom(pdf: SchedulePdfText): PreviousFiles {
  return {
    ...noPrevious(),
    dayLetters: buildOutputs(
      { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf }] },
      noPrevious(),
      now
    ).dayLetters,
  };
}

function workingSource(): SourceStatus {
  return { lastSuccessAt: '2026-09-28', lastFailureReason: null };
}

function previousDayLetters(): PreviousFiles {
  const dayLetters: DayLettersFile = { generatedAt: 'earlier', letters: { '2030-09-03': 'B' } };

  return { calendar: null, announcements: null, dayLetters, status: null };
}

test('keeps the previous events of a calendar that served an HTML error page', () => {
  const result = buildOutputs(
    { ...allOk(), holiday: { ok: true, text: '<html>Error</html>' } },
    previousCalendar(previousEvent('previous-holiday', 'holiday')),
    now
  );
  assert.deepEqual(
    result.calendar.events.filter((event) => event.source === 'holiday').map((event) => event.id),
    ['previous-holiday']
  );
  assert.deepEqual(result.failures, ['holiday: Not an iCalendar document']);
});

test('keeps the previous events of a calendar that failed to download', () => {
  const result = buildOutputs(
    { ...allOk(), school: { ok: false, reason: 'timeout' } },
    previousCalendar(previousEvent('previous-school', 'school')),
    now
  );
  assert.equal(
    result.calendar.events.some((event) => event.id === 'previous-school'),
    true
  );
  assert.deepEqual(result.failures, ['school: timeout']);
});

test('treats a calendar with zero events as a failure', () => {
  const result = buildOutputs(
    { ...allOk(), district: { ok: true, text: 'BEGIN:VCALENDAR\nEND:VCALENDAR' } },
    noPrevious(),
    now
  );
  assert.deepEqual(result.failures, ['district: no events']);
});

test('keeps the previous announcements when the deck parses to nothing', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      announcements: {
        ok: true,
        slides: [
          { title: null, paragraphs: ['Mission Statement', '', 'The district provides...'] },
        ],
      },
    },
    {
      calendar: null,
      announcements: {
        generatedAt: 'earlier',
        deckUrl: 'https://example.com/deck',
        items: [{ id: 'abcd1234', title: null, text: 'Previous item', club: null }],
      },
      dayLetters: null,
      status: null,
    },
    now
  );
  assert.deepEqual(
    result.announcements.items.map((item) => item.text),
    ['Previous item']
  );
  assert.deepEqual(result.failures, ['announcements: no items']);
});

test('publishes announcements tagged with their club and the deck address', () => {
  const result = buildOutputs(allOk(), noPrevious(), now);

  assert.equal(result.announcements.deckUrl, 'https://example.com/deck');
  assert.deepEqual(
    result.announcements.items.map((item) => item.club),
    ['Kite Flying Club', null]
  );
});

test('keeps the previous announcements when the deck failed to download', () => {
  const result = buildOutputs(
    { ...allOk(), announcements: { ok: false, reason: 'HTTP 404' } },
    {
      calendar: null,
      announcements: {
        generatedAt: 'earlier',
        deckUrl: 'https://example.com/deck',
        items: [{ id: 'abcd1234', title: null, text: 'Previous item', club: null }],
      },
      dayLetters: null,
      status: null,
    },
    now
  );

  assert.deepEqual(
    result.announcements.items.map((item) => item.text),
    ['Previous item']
  );
  assert.deepEqual(result.failures, ['announcements: HTTP 404']);
});

test('publishes the letters read from the schedule PDF', () => {
  const letters = buildOutputs(allOk(), noPrevious(), now).dayLetters?.letters ?? {};
  assert.equal(Object.keys(letters).length, 120);
  assert.equal(letters['2030-09-03'], 'A');
  assert.equal(letters['2031-01-08'], 'A');
});

test('keeps the previous letters when the schedule PDF failed to download', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      schedulePdfs: [{ source: 'pdf-url', pdf: { ok: false, reason: 'no schedule PDF link' } }],
    },
    previousDayLetters(),
    now
  );
  assert.deepEqual(result.dayLetters?.letters, { '2030-09-03': 'B' });
  assert.deepEqual(result.failures, [
    'dayLetters: pdf-url: no schedule PDF link; calendar: no first day of school found for 2026-27',
  ]);
});

test('keeps the previous letters when the schedule PDF yields too few days', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(40) }] },
    previousDayLetters(),
    now
  );
  assert.deepEqual(result.dayLetters?.letters, { '2030-09-03': 'B' });
  assert.deepEqual(result.failures, [
    'dayLetters: pdf-url: too few lettered days (40); calendar: no first day of school found for 2026-27',
  ]);
});

test('reports no failures when every source succeeds', () => {
  assert.deepEqual(buildOutputs(allOk(), noPrevious(), now).failures, []);
});

test('ignores generatedAt when deciding whether a file changed', () => {
  assert.equal(
    hasContentChanged({ generatedAt: 'a', items: [] }, { generatedAt: 'b', items: [] }),
    false
  );
  assert.equal(hasContentChanged(null, { generatedAt: 'b' }), true);
});

test('drops kept events that ended more than 7 days ago when their feed fails', () => {
  const result = buildOutputs(
    { ...allOk(), school: { ok: false, reason: 'timeout' } },
    {
      ...noPrevious(),
      calendar: {
        generatedAt: 'earlier',
        events: [
          { ...previousEvent('long-over', 'school'), start: '2026-09-20', end: '2026-09-20' },
          previousEvent('upcoming', 'school'),
        ],
      },
    },
    now
  );
  assert.deepEqual(
    result.calendar.events.filter((event) => event.source === 'school').map((event) => event.id),
    ['upcoming']
  );
});

test('passes calendar feed warnings through, naming the feed', () => {
  const repeating = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:weekly',
    'DTSTART;VALUE=DATE:20261101',
    'RRULE:FREQ=WEEKLY',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const result = buildOutputs(
    { ...allOk(), school: { ok: true, text: repeating } },
    noPrevious(),
    now
  );
  assert.deepEqual(result.warnings, [
    'school: 1 event repeats by RRULE; only its first date is published',
  ]);
});

test('keeps the previous letters when new letters disagree on more than 10% of past dates', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(120, 13) }] },
    previousLettersFrom(schoolYearPdf(120)),
    afterTheSchoolYearEnds
  );
  assert.equal(result.dayLetters?.letters['2030-09-01'], 'A');
  assert.deepEqual(result.warnings, [
    'dayLetters pdf-url: disagrees with the previous letters on 13 of 120 past dates',
  ]);
});

test('accepts new letters that disagree on 10% of past dates', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(120, 12) }] },
    previousLettersFrom(schoolYearPdf(120)),
    afterTheSchoolYearEnds
  );
  assert.equal(result.dayLetters?.letters['2030-09-01'], 'B');
  assert.deepEqual(result.failures, []);
});

test('keeps the previous letters when a colour swap flips days that already happened', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(120, 13) }] },
    previousLettersFrom(schoolYearPdf(120)),
    earlyInTheSchoolYear
  );
  assert.equal(result.dayLetters?.letters['2030-09-01'], 'A');
  assert.match(
    result.failures[0],
    /^dayLetters: pdf-url: disagrees with the previous letters on 13 of 28 past dates; calendar: covers \d+ of the previous 92 upcoming days$/
  );
});

test('accepts new letters that a snow day shifted on every later date', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(120, 28) }] },
    previousLettersFrom(schoolYearPdf(120, 120)),
    earlyInTheSchoolYear
  );
  assert.equal(result.dayLetters?.letters['2030-10-01'], 'A');
  assert.deepEqual(result.failures, []);
});

test('keeps the previous letters when the new schedule drops many upcoming days', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(105) }] },
    previousLettersFrom(schoolYearPdf(140)),
    earlyInTheSchoolYear
  );
  assert.equal(Object.keys(result.dayLetters?.letters ?? {}).length, 140);
  assert.match(
    result.failures[0],
    /^dayLetters: pdf-url: covers 77 of the previous 112 upcoming days; calendar: covers \d+ of the previous 112 upcoming days$/
  );
});

test('accepts a new school year schedule with fewer days than the finished year', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(105, 0, 2031) }] },
    previousLettersFrom(schoolYearPdf(140)),
    beforeTheNextSchoolYear
  );
  assert.equal(result.dayLetters?.letters['2031-09-01'], 'A');
  assert.deepEqual(result.failures, []);
});

test('publishes no letters file when the schedule fails and none was published before', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: { ok: false, reason: 'HTTP 403' } }] },
    noPrevious(),
    now
  );
  assert.equal(result.dayLetters, null);
  assert.deepEqual(result.failures, [
    'dayLetters: pdf-url: HTTP 403; calendar: no first day of school found for 2026-27',
  ]);
});

test('records the school-day date as the last success of a working source', () => {
  const result = buildOutputs(allOk(), noPrevious(), now);
  assert.deepEqual(result.status.sources.school, {
    lastSuccessAt: '2026-09-30',
    lastFailureReason: null,
  });
});

test('keeps the previous success date and records the reason for a failing source', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: { ok: false, reason: 'HTTP 403' } }] },
    {
      ...previousDayLetters(),
      status: {
        sources: {
          school: workingSource(),
          holiday: workingSource(),
          district: workingSource(),
          announcements: workingSource(),
          dayLetters: workingSource(),
        },
        lettersCoverThrough: '2030-09-03',
        letterSource: 'pdf-url',
        unconfirmedFirstSchoolDay: null,
        runDate: '2026-09-29',
      },
    },
    now
  );
  assert.deepEqual(result.status.sources.dayLetters, {
    lastSuccessAt: '2026-09-28',
    lastFailureReason: 'pdf-url: HTTP 403; calendar: no first day of school found for 2026-27',
  });
});

test('records a failing source that never worked as having no success date', () => {
  const result = buildOutputs(
    { ...allOk(), announcements: { ok: false, reason: 'HTTP 404' } },
    noPrevious(),
    now
  );
  assert.deepEqual(result.status.sources.announcements, {
    lastSuccessAt: null,
    lastFailureReason: 'HTTP 404',
  });
});

test('records the last lettered date as how far the letters cover', () => {
  assert.equal(buildOutputs(allOk(), noPrevious(), now).status.lettersCoverThrough, '2031-01-08');
});

test('records the school-day date of the run', () => {
  assert.equal(buildOutputs(allOk(), noPrevious(), now).status.runDate, '2026-09-30');
});

test('records no letter coverage when no letters are published', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: { ok: false, reason: 'HTTP 403' } }] },
    noPrevious(),
    now
  );
  assert.equal(result.status.lettersCoverThrough, null);
});

test('treats a malformed earlier status file as having no success dates', () => {
  const result = buildOutputs(
    { ...allOk(), announcements: { ok: false, reason: 'HTTP 404' } },
    { ...noPrevious(), status: {} as StatusFile },
    now
  );
  assert.equal(result.status.sources.announcements.lastSuccessAt, null);
});

function feedWithAllDayEvents(events: { title: string; date: string }[]): string {
  const lines = events.flatMap((event, index) => [
    'BEGIN:VEVENT',
    `UID:test-${index}`,
    `DTSTART;VALUE=DATE:${event.date.replace(/-/g, '')}`,
    `SUMMARY:${event.title}`,
    'END:VEVENT',
  ]);

  return ['BEGIN:VCALENDAR', ...lines, 'END:VCALENDAR'].join('\r\n');
}

function previousLetters(letters: DayLettersFile['letters']): PreviousFiles {
  return { ...noPrevious(), dayLetters: { generatedAt: 'earlier', letters } };
}

test('uses the repository PDF ahead of the PDF address', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      schedulePdfs: [
        { source: 'pdf-repo', pdf: schoolYearPdf(120, 120) },
        { source: 'pdf-url', pdf: schoolYearPdf(120) },
      ],
    },
    noPrevious(),
    now
  );
  assert.equal(result.dayLetters?.letters['2030-09-03'], 'B');
  assert.equal(result.status.letterSource, 'pdf-repo');
});

test('falls back to the PDF address when the repository PDF is unreadable', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      schedulePdfs: [
        { source: 'pdf-repo', pdf: { ok: false, reason: 'pdftotext failed' } },
        { source: 'pdf-url', pdf: schoolYearPdf(120) },
      ],
    },
    noPrevious(),
    now
  );
  assert.equal(result.status.letterSource, 'pdf-url');
});

test('warns about a PDF that failed when a later source supplies the letters', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      schedulePdfs: [
        { source: 'pdf-repo', pdf: { ok: false, reason: 'pdftotext failed' } },
        { source: 'pdf-url', pdf: schoolYearPdf(120) },
      ],
    },
    noPrevious(),
    now
  );
  assert.deepEqual(result.warnings, ['dayLetters pdf-repo: pdftotext failed']);
});

test('counts letters from the calendar when every PDF fails', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      schedulePdfs: [{ source: 'pdf-page', pdf: { ok: false, reason: 'schedule page HTTP 403' } }],
    },
    previousLetters({ '2026-09-30': 'A' }),
    now
  );
  assert.equal(result.dayLetters?.letters['2026-10-01'], 'B');
  assert.equal(result.status.letterSource, 'calendar');
});

test('skips district closures when counting letters from the calendar', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      district: {
        ok: true,
        text: feedWithAllDayEvents([{ title: 'SCHOOLS CLOSED', date: '2026-10-01' }]),
      },
      schedulePdfs: [],
    },
    previousLetters({ '2026-09-30': 'A' }),
    now
  );
  assert.equal(result.dayLetters?.letters['2026-10-01'], undefined);
  assert.equal(result.dayLetters?.letters['2026-10-02'], 'B');
});

test('reports the calendar as working when it supplies the letters', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [] },
    previousLetters({ '2026-09-30': 'A' }),
    now
  );
  assert.equal(result.status.sources.dayLetters.lastFailureReason, null);
});

test('rejects a PDF from an earlier school year', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-repo', pdf: schoolYearPdf(120) }] },
    noPrevious(),
    beforeTheNextSchoolYear
  );
  assert.match(
    result.failures[0],
    /^dayLetters: pdf-repo: the schedule ends 2031-01-08, in an earlier school year;/
  );
});

test('starts a new school year from the first day of school in the calendar', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      district: {
        ok: true,
        text: feedWithAllDayEvents([{ title: 'First Day of School', date: '2027-09-08' }]),
      },
      schedulePdfs: [],
    },
    previousLetters({ '2027-06-14': 'B' }),
    new Date('2027-08-20T16:00:00Z')
  );
  assert.equal(result.dayLetters?.letters['2027-09-08'], 'A');
  assert.equal(result.status.unconfirmedFirstSchoolDay, '2027-09-08');
});

test('keeps the guessed first day unconfirmed while the calendar supplies the letters', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [] },
    {
      ...previousLetters({ '2027-09-08': 'A', '2027-09-09': 'B' }),
      status: {
        ...buildOutputs(allOk(), noPrevious(), now).status,
        unconfirmedFirstSchoolDay: '2027-09-08',
      },
    },
    new Date('2027-09-10T16:00:00Z')
  );
  assert.equal(result.status.unconfirmedFirstSchoolDay, '2027-09-08');
});

test('clears the guessed first day once a PDF supplies the letters', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-repo', pdf: schoolYearPdf(120, 0, 2027) }] },
    {
      ...previousLetters({ '2027-09-08': 'A' }),
      status: {
        ...buildOutputs(allOk(), noPrevious(), now).status,
        unconfirmedFirstSchoolDay: '2027-09-08',
      },
    },
    new Date('2027-08-20T16:00:00Z')
  );
  assert.equal(result.status.unconfirmedFirstSchoolDay, null);
});

test('asks for a person when a new school year has no first day in the calendar', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [] },
    previousLetters({ '2027-06-14': 'B' }),
    new Date('2027-07-20T16:00:00Z')
  );
  assert.match(result.attention ?? '', /no letters for the 2027-28 school year/);
});

test('asks for a person when the PDF and the calendar disagree on upcoming dates', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(120) }] },
    noPrevious(),
    earlyInTheSchoolYear
  );
  assert.match(
    result.attention ?? '',
    /disagree about these upcoming dates: 2030-10-02, 2030-10-04/
  );
});

test('keeps the PDF letters when the calendar disagrees', () => {
  const result = buildOutputs(
    { ...allOk(), schedulePdfs: [{ source: 'pdf-url', pdf: schoolYearPdf(120) }] },
    noPrevious(),
    earlyInTheSchoolYear
  );
  assert.equal(result.dayLetters?.letters['2030-10-02'], 'A');
});

test('asks for a person when the repository PDF cannot be used', () => {
  const result = buildOutputs(
    {
      ...allOk(),
      schedulePdfs: [
        { source: 'pdf-repo', pdf: { ok: false, reason: 'pdftotext failed' } },
        { source: 'pdf-url', pdf: schoolYearPdf(120) },
      ],
    },
    noPrevious(),
    now
  );
  assert.match(result.attention ?? '', /could not be used: pdftotext failed/);
});

test('asks for nobody when the PDF letters reach well ahead', () => {
  assert.equal(buildOutputs(allOk(), noPrevious(), now).attention, null);
});
