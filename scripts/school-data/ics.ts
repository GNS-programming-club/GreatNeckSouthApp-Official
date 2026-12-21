export type IcsDateValue =
  | { kind: 'date'; date: string }
  | { kind: 'local'; dateTime: string; timeZone: string }
  | { kind: 'utc'; dateTime: string };

export type IcsEvent = {
  uid: string;
  summary: string;
  location: string;
  start: IcsDateValue;
  end: IcsDateValue | null;
  recurrenceId: string | null;
};

export type IcsFeed = { events: IcsEvent[]; warnings: string[] };

type ContentLine = { name: string; parameters: Map<string, string>; value: string };

type ParsedEvent = { event: IcsEvent; repeats: boolean } | { unknownTimeZone: string } | null;

const FLOATING_TIME_ZONE = 'America/New_York';
const SECONDS_PER_DAY = 86_400;
const DURATION_PATTERN = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/;

function unfoldLines(text: string): string[] {
  return text
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n');
}

function parseParameters(parameterParts: string[]): Map<string, string> {
  return new Map(
    parameterParts.map((part) => {
      const [key, ...valueParts] = part.split('=');

      return [key.toUpperCase(), valueParts.join('=').replace(/^"|"$/g, '')];
    })
  );
}

function parseContentLine(line: string): ContentLine | null {
  let insideQuotes = false;

  for (let index = 0; index < line.length; index++) {
    const character = line[index];

    if (character === '"') {
      insideQuotes = !insideQuotes;
    } else if (character === ':' && !insideQuotes) {
      const [name, ...parameterParts] = line.slice(0, index).split(';');

      return {
        name: name.trim().toUpperCase(),
        parameters: parseParameters(parameterParts),
        value: line.slice(index + 1),
      };
    }
  }

  return null;
}

function unescapeText(value: string): string {
  return value.replace(/\\([\\;,nN])/g, (_match, character: string) =>
    character === 'n' || character === 'N' ? '\n' : character
  );
}

function parseDateValue(line: ContentLine | undefined): IcsDateValue | null {
  if (!line) {
    return null;
  }

  const value = line.value.trim();
  const dateMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(value);

  if (dateMatch) {
    const [, year, month, day] = dateMatch;

    return { kind: 'date', date: `${year}-${month}-${day}` };
  }

  const dateTimeMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(value);

  if (!dateTimeMatch) {
    return null;
  }

  const [, year, month, day, hour, minute, second, utcMarker] = dateTimeMatch;
  const dateTime = `${year}-${month}-${day}T${hour}:${minute}:${second}`;

  if (utcMarker) {
    return { kind: 'utc', dateTime };
  }

  return { kind: 'local', dateTime, timeZone: line.parameters.get('TZID') ?? FLOATING_TIME_ZONE };
}

function isKnownTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });

    return true;
  } catch {
    return false;
  }
}

function durationInSeconds(value: string): number | null {
  const match = DURATION_PATTERN.exec(value.trim());

  if (!match) {
    return null;
  }

  const [, sign, weeks, days, hours, minutes, seconds] = match;
  const total =
    Number(weeks ?? 0) * 7 * SECONDS_PER_DAY +
    Number(days ?? 0) * SECONDS_PER_DAY +
    Number(hours ?? 0) * 3600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0);

  return sign === '-' ? -total : total;
}

function addSeconds(start: IcsDateValue, seconds: number): IcsDateValue {
  if (start.kind === 'date') {
    const shifted = new Date(
      Date.parse(`${start.date}T00:00:00Z`) + Math.trunc(seconds / SECONDS_PER_DAY) * 86_400_000
    );

    return { kind: 'date', date: shifted.toISOString().slice(0, 10) };
  }

  const dateTime = new Date(Date.parse(`${start.dateTime}Z`) + seconds * 1000)
    .toISOString()
    .slice(0, 19);

  return { ...start, dateTime };
}

function endOf(properties: Map<string, ContentLine>, start: IcsDateValue): IcsDateValue | null {
  const end = parseDateValue(properties.get('DTEND'));
  const duration = properties.get('DURATION');

  if (end || !duration) {
    return end;
  }

  const seconds = durationInSeconds(duration.value);

  return seconds === null ? null : addSeconds(start, seconds);
}

function toIcsEvent(properties: Map<string, ContentLine>): ParsedEvent {
  const uid = properties.get('UID')?.value.trim();
  const start = parseDateValue(properties.get('DTSTART'));

  if (!uid || !start) {
    return null;
  }

  if (properties.get('STATUS')?.value.trim().toUpperCase() === 'CANCELLED') {
    return null;
  }

  const end = endOf(properties, start);
  const unknownTimeZone = [start, end].find(
    (value) => value?.kind === 'local' && !isKnownTimeZone(value.timeZone)
  );

  if (unknownTimeZone?.kind === 'local') {
    return { unknownTimeZone: unknownTimeZone.timeZone };
  }

  return {
    event: {
      uid,
      summary: unescapeText(properties.get('SUMMARY')?.value ?? ''),
      location: unescapeText(properties.get('LOCATION')?.value ?? ''),
      start,
      end,
      recurrenceId: properties.get('RECURRENCE-ID')?.value.trim() || null,
    },
    repeats: properties.has('RRULE'),
  };
}

function warningsFor(skippedByTimeZone: Map<string, number>, repeatingCount: number): string[] {
  const warnings = [...skippedByTimeZone].map(
    ([timeZone, count]) =>
      `skipped ${count} ${count === 1 ? 'event' : 'events'} with unknown time zone ${timeZone}`
  );

  if (repeatingCount > 0) {
    warnings.push(
      repeatingCount === 1
        ? '1 event repeats by RRULE; only its first date is published'
        : `${repeatingCount} events repeat by RRULE; only their first date is published`
    );
  }

  return warnings;
}

export function parseIcs(text: string): IcsFeed {
  const lines = unfoldLines(text);

  if (!lines.some((line) => line.trim().toUpperCase() === 'BEGIN:VCALENDAR')) {
    throw new Error('Not an iCalendar document');
  }

  const events: IcsEvent[] = [];
  const skippedByTimeZone = new Map<string, number>();
  let repeatingCount = 0;
  let currentEvent: Map<string, ContentLine> | null = null;
  let nestedComponentDepth = 0;

  for (const line of lines) {
    const contentLine = parseContentLine(line);

    if (!contentLine) {
      continue;
    }

    const componentName = contentLine.value.trim().toUpperCase();

    if (contentLine.name === 'BEGIN' && componentName === 'VEVENT') {
      currentEvent = new Map();
      nestedComponentDepth = 0;
    } else if (
      contentLine.name === 'END' &&
      componentName === 'VEVENT' &&
      nestedComponentDepth === 0
    ) {
      const parsed = currentEvent ? toIcsEvent(currentEvent) : null;

      if (parsed && 'unknownTimeZone' in parsed) {
        skippedByTimeZone.set(
          parsed.unknownTimeZone,
          (skippedByTimeZone.get(parsed.unknownTimeZone) ?? 0) + 1
        );
      } else if (parsed) {
        events.push(parsed.event);
        repeatingCount += parsed.repeats ? 1 : 0;
      }

      currentEvent = null;
    } else if (currentEvent && contentLine.name === 'BEGIN') {
      nestedComponentDepth++;
    } else if (currentEvent && contentLine.name === 'END') {
      nestedComponentDepth--;
    } else if (currentEvent && nestedComponentDepth === 0) {
      currentEvent.set(contentLine.name, contentLine);
    }
  }

  return { events, warnings: warningsFor(skippedByTimeZone, repeatingCount) };
}
