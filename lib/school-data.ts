import type { Announcement } from '../scripts/school-data/announcements.ts';
import type { AnnouncementsFile, CalendarFile } from '../scripts/school-data/build-outputs.ts';
import type { CalendarEvent } from '../scripts/school-data/calendar.ts';

import { addDays } from './day-letters.ts';

export type { Announcement, AnnouncementsFile, CalendarEvent, CalendarFile };

const SOURCES = new Set(['school', 'holiday', 'district']);
const YOUNGER_STUDENT_PATTERNS = [
  /\bGr\. K-\d/,
  /\bPre[- ]?K(indergarten)?\b/i,
  /\bElementary\b/i,
  /\bMiddle School\b/i,
  /^MS\b/,
  /\bFifth[- ]Grade\b/i,
];
const CLOSURE_PATTERN = /^SCHOOLS CLOSED/i;
const MILLISECONDS_PER_MINUTE = 60_000;
const EVENT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2}))?$/;
const TRUSTED_DECK_PATTERN =
  /^https:\/\/docs\.google\.com\/presentation\/d\/[\w-]+(?:\/[\w-]*)*(?:[?#]\S*)?$/;
const MAXIMUM_EVENTS = 2000;
const MAXIMUM_ANNOUNCEMENTS = 100;
const MAXIMUM_TITLE_LENGTH = 300;
const MAXIMUM_NAME_LENGTH = 200;
const MAXIMUM_ANNOUNCEMENT_TEXT_LENGTH = 2000;
const RETRY_DELAYS_MILLISECONDS = [30_000, 120_000, 300_000];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isEventDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    EVENT_DATE_PATTERN.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(`${value.slice(0, 10)}T00:00:00Z`).toISOString().startsWith(value.slice(0, 10))
  );
}

function shorten(text: string, maximumLength: number): string {
  return text.length > maximumLength ? `${text.slice(0, maximumLength - 1)}…` : text;
}

function shortenOptional(text: string | null, maximumLength: number): string | null {
  return text === null ? null : shorten(text, maximumLength);
}

function isCalendarEvent(value: unknown): value is CalendarEvent {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    SOURCES.has(value.source as string) &&
    typeof value.allDay === 'boolean' &&
    isEventDate(value.start) &&
    isEventDate(value.end) &&
    (value.location === null || typeof value.location === 'string')
  );
}

function toBoundedEvent(event: CalendarEvent): CalendarEvent {
  return {
    ...event,
    title: shorten(event.title, MAXIMUM_TITLE_LENGTH),
    location: shortenOptional(event.location, MAXIMUM_NAME_LENGTH),
  };
}

function isOptionalText(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === 'string';
}

function toTrustedDeckUrl(value: string | null | undefined): string | null {
  return value && TRUSTED_DECK_PATTERN.test(value) ? value : null;
}

function toAnnouncement(value: unknown): Announcement | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.text !== 'string' ||
    !isOptionalText(value.title) ||
    !isOptionalText(value.club)
  ) {
    return null;
  }

  return {
    id: value.id,
    title: shortenOptional(value.title ?? null, MAXIMUM_TITLE_LENGTH),
    text: shorten(value.text, MAXIMUM_ANNOUNCEMENT_TEXT_LENGTH),
    club: shortenOptional(value.club ?? null, MAXIMUM_NAME_LENGTH),
  };
}

export function parseCalendarFile(value: unknown): CalendarFile | null {
  if (!isRecord(value) || typeof value.generatedAt !== 'string' || !Array.isArray(value.events)) {
    return null;
  }

  return value.events.every(isCalendarEvent)
    ? {
        generatedAt: value.generatedAt,
        events: value.events.slice(0, MAXIMUM_EVENTS).map(toBoundedEvent),
      }
    : null;
}

export function parseAnnouncementsFile(value: unknown): AnnouncementsFile | null {
  if (!isRecord(value) || typeof value.generatedAt !== 'string' || !Array.isArray(value.items)) {
    return null;
  }

  if (!isOptionalText(value.deckUrl)) {
    return null;
  }

  const items = value.items.slice(0, MAXIMUM_ANNOUNCEMENTS).map(toAnnouncement);

  return items.every((item) => item !== null)
    ? { generatedAt: value.generatedAt, deckUrl: toTrustedDeckUrl(value.deckUrl), items }
    : null;
}

export function schoolDataRetryDelay(failedAttempts: number): number {
  const delayIndex = Math.min(Math.max(failedAttempts, 1), RETRY_DELAYS_MILLISECONDS.length) - 1;

  return RETRY_DELAYS_MILLISECONDS[delayIndex];
}

export function isForHighSchool(event: CalendarEvent): boolean {
  return (
    event.source !== 'district' ||
    !YOUNGER_STUDENT_PATTERNS.some((pattern) => pattern.test(event.title))
  );
}

function isHoliday(event: CalendarEvent): boolean {
  return event.source === 'holiday' || CLOSURE_PATTERN.test(event.title);
}

function lastDate(event: CalendarEvent): string {
  const endDate = event.end.slice(0, 10);

  if (
    !event.allDay &&
    event.end.slice(11, 19) === '00:00:00' &&
    endDate > event.start.slice(0, 10)
  ) {
    return addDays(endDate, -1);
  }

  return endDate;
}

function coversDate(event: CalendarEvent, isoDate: string): boolean {
  return event.start.slice(0, 10) <= isoDate && isoDate <= lastDate(event);
}

export function eventsOnDate(events: CalendarEvent[], isoDate: string): CalendarEvent[] {
  return events.filter(
    (event) => !isHoliday(event) && isForHighSchool(event) && coversDate(event, isoDate)
  );
}

export function holidaysOnDate(events: CalendarEvent[], isoDate: string): CalendarEvent[] {
  return events.filter((event) => isHoliday(event) && coversDate(event, isoDate));
}

export function nextEventAfter(events: CalendarEvent[], isoDate: string): CalendarEvent | null {
  return (
    events.find(
      (event) => !isHoliday(event) && isForHighSchool(event) && event.start.slice(0, 10) > isoDate
    ) ?? null
  );
}

const STALE_AFTER_MILLISECONDS = 3 * 60 * MILLISECONDS_PER_MINUTE;
const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function isSameLocalDay(first: Date, second: Date): boolean {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function clockTime(date: Date): string {
  const hour = date.getHours() % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${hour}:${minutes} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
}

function checkedDay(checked: Date, now: Date): string {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

  if (isSameLocalDay(checked, now)) {
    return 'today';
  }

  if (isSameLocalDay(checked, yesterday)) {
    return 'yesterday';
  }

  const monthDay = `${SHORT_MONTH_NAMES[checked.getMonth()]} ${checked.getDate()}`;

  return checked.getFullYear() === now.getFullYear()
    ? monthDay
    : `${monthDay}, ${checked.getFullYear()}`;
}

export function lastCheckedNotice(checkedAt: number | null, now: Date): string | null {
  if (checkedAt === null || now.getTime() - checkedAt < STALE_AFTER_MILLISECONDS) {
    return null;
  }

  const checked = new Date(checkedAt);

  return `Last checked ${checkedDay(checked, now)} at ${clockTime(checked)}`;
}

export function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) {
    return 'All day';
  }

  const [hour, minute] = event.start.slice(11, 16).split(':').map(Number);
  const suffix = hour >= 12 ? 'PM' : 'AM';

  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')} ${suffix}`;
}
