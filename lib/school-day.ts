import type { DayLetter, DayLetters, DayStatus } from './day-letters.ts';
import { isForHighSchool, type CalendarEvent } from './school-data.ts';

const CLOSURE_TITLE_PATTERN = /\bschools? closed\b|\bno school\b/i;
const MILLISECONDS_PER_DAY = 86_400_000;
const WEEKDAY_ONLY_HORIZON_DAYS = 3;

function utcMidnight(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);

  return new Date(Date.UTC(year, month - 1, day));
}

function isWeekend(isoDate: string): boolean {
  const weekday = utcMidnight(isoDate).getUTCDay();

  return weekday === 0 || weekday === 6;
}

function closesSchoolOn(event: CalendarEvent, isoDate: string): boolean {
  return (
    event.allDay &&
    CLOSURE_TITLE_PATTERN.test(event.title) &&
    isForHighSchool(event) &&
    event.start.slice(0, 10) <= isoDate &&
    isoDate <= event.end.slice(0, 10)
  );
}

export function resolveSchoolDay(
  isoDate: string,
  dayStatus: DayStatus,
  events: CalendarEvent[]
): DayStatus {
  if (events.some((event) => closesSchoolOn(event, isoDate))) {
    return { kind: 'no-school' };
  }

  if (dayStatus.kind === 'unknown' && isWeekend(isoDate)) {
    return { kind: 'no-school' };
  }

  return dayStatus;
}

export function nextSchoolDayLabel(
  todayIso: string,
  nextSchoolDay: { date: string; letter: DayLetter } | null
): string | null {
  if (!nextSchoolDay) {
    return null;
  }

  const nextDate = utcMidnight(nextSchoolDay.date);
  const daysAway = Math.round(
    (nextDate.getTime() - utcMidnight(todayIso).getTime()) / MILLISECONDS_PER_DAY
  );
  const when = nextDate.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    ...(daysAway > WEEKDAY_ONLY_HORIZON_DAYS ? { month: 'short', day: 'numeric' } : {}),
  });

  return `Next: ${nextSchoolDay.letter} day, ${when}`;
}

export function nextOpenSchoolDay(
  isoDate: string,
  letters: DayLetters | null,
  events: CalendarEvent[]
): { date: string; letter: DayLetter } | null {
  if (!letters) {
    return null;
  }

  const date = Object.keys(letters)
    .sort()
    .find(
      (candidate) =>
        candidate > isoDate && !events.some((event) => closesSchoolOn(event, candidate))
    );

  return date ? { date, letter: letters[date] } : null;
}
