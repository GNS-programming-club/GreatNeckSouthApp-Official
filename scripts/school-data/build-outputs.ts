import { parseAnnouncements, type Announcement } from './announcements.ts';
import { describeAttention } from './attention.ts';
import {
  dropLongPastEvents,
  schoolDateOf,
  sortCalendarEvents,
  toCalendarEvents,
  type CalendarEvent,
  type CalendarSource,
} from './calendar.ts';
import { parseDayLetters, type DayLetters } from './day-letters.ts';
import { parseIcs, type IcsFeed } from './ics.ts';
import { lettersFromCalendar, schoolYearStartOf } from './letters-from-calendar.ts';
import type { SlideText } from './slides.ts';

export type SourceText = { ok: true; text: string } | { ok: false; reason: string };

export type SourceSlides = { ok: true; slides: SlideText[] } | { ok: false; reason: string };

export type SchedulePdfText =
  | { ok: true; wordBoxes: string; drawing: string }
  | { ok: false; reason: string };

export type LetterSource = 'pdf-repo' | 'pdf-url' | 'pdf-page' | 'calendar';

export type SchedulePdfCandidate = {
  source: Exclude<LetterSource, 'calendar'>;
  pdf: SchedulePdfText;
};

export type FetchedSources = {
  school: SourceText;
  holiday: SourceText;
  district: SourceText;
  announcements: SourceSlides;
  announcementsDeckUrl: string;
  clubNames: string[];
  schedulePdfs: SchedulePdfCandidate[];
};

export type CalendarFile = { generatedAt: string; events: CalendarEvent[] };

export type AnnouncementsFile = {
  generatedAt: string;
  deckUrl: string | null;
  items: Announcement[];
};

export type DayLettersFile = { generatedAt: string; letters: DayLetters };

export type SourceName = CalendarSource | 'announcements' | 'dayLetters';

export type SourceStatus = {
  lastSuccessAt: string | null;
  lastFailureReason: string | null;
};

export type StatusFile = {
  sources: Record<SourceName, SourceStatus>;
  lettersCoverThrough: string | null;
  letterSource: LetterSource | null;
  unconfirmedFirstSchoolDay: string | null;
  runDate: string;
};

export type PreviousFiles = {
  calendar: CalendarFile | null;
  announcements: AnnouncementsFile | null;
  dayLetters: DayLettersFile | null;
  status: StatusFile | null;
};

export type BuildResult = {
  calendar: CalendarFile;
  announcements: AnnouncementsFile;
  dayLetters: DayLettersFile | null;
  status: StatusFile;
  attention: string | null;
  failures: string[];
  warnings: string[];
};

type ChosenLetters = {
  letters: DayLetters;
  source: LetterSource;
  unconfirmedFirstSchoolDay: string | null;
};

type LetterDecision = {
  chosen: ChosenLetters | null;
  failedAttempts: string[];
  rejectedRepositoryPdf: string | null;
  disagreeingDates: string[];
  missingSchoolYear: string | null;
};

export const SOURCE_NAMES: SourceName[] = [
  'school',
  'holiday',
  'district',
  'announcements',
  'dayLetters',
];
const CALENDAR_SOURCES: CalendarSource[] = ['school', 'holiday', 'district'];
const MINIMUM_LETTERED_DAYS = 100;
const MAXIMUM_DISAGREEING_SHARE = 0.1;
const MINIMUM_SHARE_OF_UPCOMING_DAYS = 0.8;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function readCalendarFeed(source: SourceText): IcsFeed {
  if (!source.ok) {
    throw new Error(source.reason);
  }

  const feed = parseIcs(source.text);

  if (feed.events.length === 0) {
    throw new Error('no events');
  }

  return feed;
}

function readAnnouncements(source: SourceSlides, clubNames: string[]): Announcement[] {
  if (!source.ok) {
    throw new Error(source.reason);
  }

  const items = parseAnnouncements(source.slides, clubNames);

  if (items.length === 0) {
    throw new Error('no items');
  }

  return items;
}

function checkAgainstPrevious(
  letters: DayLetters,
  previous: DayLetters | null,
  runDate: string
): void {
  if (!previous) {
    return;
  }

  const upcomingPreviousDates = Object.keys(previous).filter((date) => date >= runDate);
  const keptUpcomingCount = upcomingPreviousDates.filter((date) => date in letters).length;

  if (keptUpcomingCount < upcomingPreviousDates.length * MINIMUM_SHARE_OF_UPCOMING_DAYS) {
    throw new Error(
      `covers ${keptUpcomingCount} of the previous ${upcomingPreviousDates.length} upcoming days`
    );
  }

  const pastSharedDates = Object.keys(letters).filter((date) => date < runDate && date in previous);
  const disagreeing = pastSharedDates.filter((date) => letters[date] !== previous[date]).length;

  if (disagreeing > pastSharedDates.length * MAXIMUM_DISAGREEING_SHARE) {
    throw new Error(
      `disagrees with the previous letters on ${disagreeing} of ${pastSharedDates.length} past dates`
    );
  }
}

function readSchedulePdf(
  source: SchedulePdfText,
  previous: DayLetters | null,
  runDate: string
): DayLetters {
  if (!source.ok) {
    throw new Error(source.reason);
  }

  const letters = parseDayLetters(source.wordBoxes, source.drawing);
  const count = Object.keys(letters).length;

  if (count < MINIMUM_LETTERED_DAYS) {
    throw new Error(`too few lettered days (${count})`);
  }

  const lastDate = lastLetteredDate(letters) ?? runDate;

  if (schoolYearStartOf(lastDate) < schoolYearStartOf(runDate)) {
    throw new Error(`the schedule ends ${lastDate}, in an earlier school year`);
  }

  checkAgainstPrevious(letters, previous, runDate);

  return letters;
}

function lastLetteredDate(letters: DayLetters | null): string | null {
  const dates = Object.keys(letters ?? {}).sort();

  return dates.at(-1) ?? null;
}

function calendarDisagreements(
  pdfLetters: DayLetters,
  events: CalendarEvent[],
  runDate: string
): string[] {
  const predicted = lettersFromCalendar(pdfLetters, events, runDate);

  if (predicted.kind === 'missing-school-year') {
    return [];
  }

  const lastPredictedDate = lastLetteredDate(predicted.letters) ?? runDate;
  const lastPdfDate = lastLetteredDate(pdfLetters) ?? runDate;
  const lastComparedDate = lastPredictedDate < lastPdfDate ? lastPredictedDate : lastPdfDate;
  const dates = new Set([...Object.keys(pdfLetters), ...Object.keys(predicted.letters)]);

  return [...dates]
    .filter(
      (date) =>
        date >= runDate && date <= lastComparedDate && pdfLetters[date] !== predicted.letters[date]
    )
    .sort();
}

function carriedUnconfirmedFirstDay(previous: StatusFile | null, runDate: string): string | null {
  const firstDay = previous?.unconfirmedFirstSchoolDay;

  if (typeof firstDay !== 'string') {
    return null;
  }

  return schoolYearStartOf(firstDay) === schoolYearStartOf(runDate) ? firstDay : null;
}

function decideLetters(
  schedulePdfs: SchedulePdfCandidate[],
  previous: PreviousFiles,
  events: CalendarEvent[],
  runDate: string
): LetterDecision {
  const previousLetters = previous.dayLetters?.letters ?? null;
  const failedAttempts: string[] = [];
  let rejectedRepositoryPdf: string | null = null;

  for (const candidate of schedulePdfs) {
    try {
      const letters = readSchedulePdf(candidate.pdf, previousLetters, runDate);

      return {
        chosen: { letters, source: candidate.source, unconfirmedFirstSchoolDay: null },
        failedAttempts,
        rejectedRepositoryPdf,
        disagreeingDates: calendarDisagreements(letters, events, runDate),
        missingSchoolYear: null,
      };
    } catch (error) {
      failedAttempts.push(`${candidate.source}: ${errorMessage(error)}`);

      if (candidate.source === 'pdf-repo') {
        rejectedRepositoryPdf = errorMessage(error);
      }
    }
  }

  const noChoice = { chosen: null, rejectedRepositoryPdf, disagreeingDates: [] };
  const predicted = lettersFromCalendar(previousLetters, events, runDate);

  if (predicted.kind === 'missing-school-year') {
    return {
      ...noChoice,
      failedAttempts: [
        ...failedAttempts,
        `calendar: no first day of school found for ${predicted.schoolYear}`,
      ],
      missingSchoolYear: predicted.schoolYear,
    };
  }

  try {
    checkAgainstPrevious(predicted.letters, previousLetters, runDate);
  } catch (error) {
    return {
      ...noChoice,
      failedAttempts: [...failedAttempts, `calendar: ${errorMessage(error)}`],
      missingSchoolYear: null,
    };
  }

  const unconfirmedFirstSchoolDay =
    predicted.kind === 'new-school-year'
      ? predicted.firstDay
      : carriedUnconfirmedFirstDay(previous.status, runDate);

  return {
    chosen: { letters: predicted.letters, source: 'calendar', unconfirmedFirstSchoolDay },
    failedAttempts,
    rejectedRepositoryPdf,
    disagreeingDates: [],
    missingSchoolYear: null,
  };
}

function buildStatus(
  failureReasons: Map<SourceName, string>,
  previous: StatusFile | null,
  letters: DayLetters | null,
  chosen: ChosenLetters | null,
  runDate: string
): StatusFile {
  const sources = Object.fromEntries(
    SOURCE_NAMES.map((source) => {
      const failureReason = failureReasons.get(source);
      const sourceStatus: SourceStatus = failureReason
        ? {
            lastSuccessAt: previous?.sources?.[source]?.lastSuccessAt ?? null,
            lastFailureReason: failureReason,
          }
        : { lastSuccessAt: runDate, lastFailureReason: null };

      return [source, sourceStatus];
    })
  ) as Record<SourceName, SourceStatus>;

  return {
    sources,
    lettersCoverThrough: lastLetteredDate(letters),
    letterSource: chosen ? chosen.source : (previous?.letterSource ?? null),
    unconfirmedFirstSchoolDay: chosen
      ? chosen.unconfirmedFirstSchoolDay
      : carriedUnconfirmedFirstDay(previous, runDate),
    runDate,
  };
}

export function buildOutputs(
  fetched: FetchedSources,
  previous: PreviousFiles,
  now: Date
): BuildResult {
  const failureReasons = new Map<SourceName, string>();
  const warnings: string[] = [];
  const events: CalendarEvent[] = [];

  for (const source of CALENDAR_SOURCES) {
    try {
      const feed = readCalendarFeed(fetched[source]);
      events.push(...toCalendarEvents(feed.events, source, now));
      warnings.push(...feed.warnings.map((warning) => `${source}: ${warning}`));
    } catch (error) {
      failureReasons.set(source, errorMessage(error));
      const keptEvents = previous.calendar?.events.filter((event) => event.source === source) ?? [];
      events.push(...dropLongPastEvents(keptEvents, now));
    }
  }

  let items: Announcement[];

  try {
    items = readAnnouncements(fetched.announcements, fetched.clubNames);
  } catch (error) {
    failureReasons.set('announcements', errorMessage(error));
    items = previous.announcements?.items ?? [];
  }

  const runDate = schoolDateOf(now);
  const decision = decideLetters(fetched.schedulePdfs, previous, events, runDate);
  const letters = decision.chosen?.letters ?? previous.dayLetters?.letters ?? null;

  if (decision.chosen) {
    warnings.push(...decision.failedAttempts.map((attempt) => `dayLetters ${attempt}`));
  } else {
    failureReasons.set('dayLetters', decision.failedAttempts.join('; '));
  }

  const generatedAt = now.toISOString();
  const status = buildStatus(failureReasons, previous.status, letters, decision.chosen, runDate);

  return {
    calendar: { generatedAt, events: sortCalendarEvents(events) },
    announcements: { generatedAt, deckUrl: fetched.announcementsDeckUrl, items },
    dayLetters: letters ? { generatedAt, letters } : null,
    status,
    attention: describeAttention({
      runDate,
      lettersCoverThrough: status.lettersCoverThrough,
      disagreeingDates: decision.disagreeingDates,
      unconfirmedFirstSchoolDay: status.unconfirmedFirstSchoolDay,
      missingSchoolYear: decision.missingSchoolYear,
      rejectedRepositoryPdf: decision.rejectedRepositoryPdf,
    }),
    failures: [...failureReasons].map(([source, reason]) => `${source}: ${reason}`),
    warnings,
  };
}

export function hasContentChanged<FileShape extends { generatedAt: string }>(
  previous: FileShape | null,
  next: FileShape
): boolean {
  if (!previous) {
    return true;
  }

  return (
    JSON.stringify({ ...previous, generatedAt: '' }) !==
    JSON.stringify({ ...next, generatedAt: '' })
  );
}
