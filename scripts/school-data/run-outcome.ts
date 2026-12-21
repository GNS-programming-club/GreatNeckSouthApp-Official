import { SOURCE_NAMES, type StatusFile } from './build-outputs.ts';

export type RunOutcome = { exitCode: number; annotations: string[] };

const MINIMUM_DAYS_OF_LETTERS_AHEAD = 30;
const MILLISECONDS_PER_DAY = 86_400_000;

function escapeAnnotation(message: string): string {
  return message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MILLISECONDS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

function letterCoverageError(lettersCoverThrough: string | null, runDate: string): string | null {
  if (!lettersCoverThrough) {
    return 'no day letters are published';
  }

  if (lettersCoverThrough < shiftDate(runDate, MINIMUM_DAYS_OF_LETTERS_AHEAD)) {
    return `day letters cover only through ${lettersCoverThrough}, fewer than ${MINIMUM_DAYS_OF_LETTERS_AHEAD} days ahead`;
  }

  return null;
}

function wasLetterCoverageShort(previousStatus: StatusFile | null): boolean {
  if (typeof previousStatus?.runDate !== 'string') {
    return false;
  }

  return letterCoverageError(previousStatus.lettersCoverThrough, previousStatus.runDate) !== null;
}

export function decideRunOutcome(run: {
  previousStatus: StatusFile | null;
  status: StatusFile;
  warnings: string[];
}): RunOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const source of SOURCE_NAMES) {
    const { lastSuccessAt, lastFailureReason } = run.status.sources[source];

    if (lastFailureReason === null) {
      continue;
    }

    const previous = run.previousStatus?.sources?.[source];
    const workedLastRun = previous !== undefined && previous.lastFailureReason === null;

    if (workedLastRun) {
      errors.push(`${source} started failing, previous data kept: ${lastFailureReason}`);
    } else {
      warnings.push(
        `${source} still failing, last worked ${lastSuccessAt ?? 'never'}: ${lastFailureReason}`
      );
    }
  }

  const coverageError = letterCoverageError(run.status.lettersCoverThrough, run.status.runDate);

  if (coverageError && wasLetterCoverageShort(run.previousStatus)) {
    warnings.push(coverageError);
  } else if (coverageError) {
    errors.push(coverageError);
  }

  warnings.push(...run.warnings);

  return {
    exitCode: errors.length > 0 ? 1 : 0,
    annotations: [
      ...errors.map((message) => `::error::${escapeAnnotation(message)}`),
      ...warnings.map((message) => `::warning::${escapeAnnotation(message)}`),
    ],
  };
}
