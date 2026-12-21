import type { CalendarEvent } from './calendar.ts';
import type { DayLetter, DayLetters } from './day-letters.ts';

export type LetterAnchor = { date: string; letter: DayLetter };

export type CalendarLetters =
  | { kind: 'continued'; letters: DayLetters }
  | { kind: 'new-school-year'; letters: DayLetters; firstDay: string }
  | { kind: 'missing-school-year'; schoolYear: string };

const CLOSURE_TITLE_PATTERN = /\bschools? closed\b|\bno school\b/i;
const HOLIDAYS_THAT_CLOSE_SCHOOL = new Set(['memorial day', 'labor day']);
const FIRST_DAY_TITLE_PATTERN =
  /\bfirst day of (school|classes)\b|\bfirst day for students\b|\bschools? opens?\b|\bclasses (begin|start)\b/i;
const LAST_DAY_TITLE_PATTERN = /\blast day of (school|classes)\b/i;
const YOUNGER_STUDENT_TITLE_PATTERN =
  /\belementary\b|\bmiddle school\b|^MS\b|\bpre[- ]?k(indergarten)?\b|\bkindergarten\b/i;
const FIRST_DAY_MONTHS = new Set(['08', '09']);
const MILLISECONDS_PER_DAY = 86_400_000;

function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + MILLISECONDS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

function isWeekday(date: string): boolean {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();

  return weekday !== 0 && weekday !== 6;
}

function otherLetter(letter: DayLetter): DayLetter {
  return letter === 'A' ? 'B' : 'A';
}

function datesCovered(event: CalendarEvent): string[] {
  const dates: string[] = [];
  const lastDate = event.end.slice(0, 10);

  for (let date = event.start.slice(0, 10); date <= lastDate; date = nextDate(date)) {
    dates.push(date);
  }

  return dates;
}

function closesSchool(event: CalendarEvent): boolean {
  if (!event.allDay) {
    return false;
  }

  if (event.source === 'holiday') {
    return HOLIDAYS_THAT_CLOSE_SCHOOL.has(event.title.trim().toLowerCase());
  }

  return event.source === 'district' && CLOSURE_TITLE_PATTERN.test(event.title);
}

function isHighSchoolDayMarker(event: CalendarEvent, titlePattern: RegExp): boolean {
  return (
    event.allDay &&
    event.source !== 'holiday' &&
    titlePattern.test(event.title) &&
    !YOUNGER_STUDENT_TITLE_PATTERN.test(event.title)
  );
}

export function schoolYearStartOf(date: string): number {
  const year = Number(date.slice(0, 4));

  return Number(date.slice(5, 7)) >= 7 ? year : year - 1;
}

function schoolYearLabel(startYear: number): string {
  return `${startYear}-${String(startYear + 1).slice(2)}`;
}

function startDateOf(event: CalendarEvent): string {
  return event.start.slice(0, 10);
}

function lastDayOfSchoolYear(events: CalendarEvent[], startYear: number): string {
  const lastDays = events
    .filter((event) => isHighSchoolDayMarker(event, LAST_DAY_TITLE_PATTERN))
    .map(startDateOf)
    .filter((date) => schoolYearStartOf(date) === startYear)
    .sort();

  return lastDays.at(-1) ?? `${startYear + 1}-06-30`;
}

function firstDayOfSchoolYear(events: CalendarEvent[], startYear: number): string | null {
  const firstDays = events
    .filter((event) => isHighSchoolDayMarker(event, FIRST_DAY_TITLE_PATTERN))
    .map(startDateOf)
    .filter((date) => date.startsWith(`${startYear}-`) && FIRST_DAY_MONTHS.has(date.slice(5, 7)))
    .sort();

  return firstDays[0] ?? null;
}

function latestAnchor(knownLetters: DayLetters | null, runDate: string): LetterAnchor | null {
  const date = Object.keys(knownLetters ?? {})
    .filter((candidate) => candidate <= runDate)
    .sort()
    .at(-1);

  return date && knownLetters ? { date, letter: knownLetters[date] } : null;
}

export function closureDates(events: CalendarEvent[]): Set<string> {
  return new Set(events.filter(closesSchool).flatMap(datesCovered));
}

export function countLetters(
  anchor: LetterAnchor,
  closures: Set<string>,
  throughDate: string
): DayLetters {
  const letters: DayLetters = {};
  let letter = anchor.letter;

  for (let date = nextDate(anchor.date); date <= throughDate; date = nextDate(date)) {
    if (isWeekday(date) && !closures.has(date)) {
      letter = otherLetter(letter);
      letters[date] = letter;
    }
  }

  return letters;
}

export function lettersFromCalendar(
  knownLetters: DayLetters | null,
  events: CalendarEvent[],
  runDate: string
): CalendarLetters {
  const anchor = latestAnchor(knownLetters, runDate);
  const runSchoolYear = schoolYearStartOf(runDate);
  const closures = closureDates(events);

  if (anchor && knownLetters && schoolYearStartOf(anchor.date) === runSchoolYear) {
    const keptLetters = Object.fromEntries(
      Object.entries(knownLetters).filter(([date]) => date <= anchor.date)
    );
    const countedLetters = countLetters(
      anchor,
      closures,
      lastDayOfSchoolYear(events, runSchoolYear)
    );

    return { kind: 'continued', letters: { ...keptLetters, ...countedLetters } };
  }

  const firstDay = firstDayOfSchoolYear(events, runSchoolYear);

  if (!firstDay) {
    return { kind: 'missing-school-year', schoolYear: schoolYearLabel(runSchoolYear) };
  }

  const keptLetters = Object.fromEntries(
    Object.entries(knownLetters ?? {}).filter(([date]) => date < firstDay)
  );
  const newYearLetters: DayLetters = {
    [firstDay]: 'A',
    ...countLetters(
      { date: firstDay, letter: 'A' },
      closures,
      lastDayOfSchoolYear(events, runSchoolYear)
    ),
  };

  return { kind: 'new-school-year', letters: { ...keptLetters, ...newYearLetters }, firstDay };
}
