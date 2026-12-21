import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SourceStatus, StatusFile } from './build-outputs.ts';
import { decideRunOutcome } from './run-outcome.ts';

const today = '2026-12-20';

function working(): SourceStatus {
  return { lastSuccessAt: '2026-12-19', lastFailureReason: null };
}

function failing(reason: string): SourceStatus {
  return { lastSuccessAt: '2026-11-30', lastFailureReason: reason };
}

function statusWith(sources: Partial<StatusFile['sources']>): StatusFile {
  return {
    sources: {
      school: working(),
      holiday: working(),
      district: working(),
      announcements: working(),
      dayLetters: working(),
      ...sources,
    },
    lettersCoverThrough: '2027-06-25',
    letterSource: 'pdf-url',
    unconfirmedFirstSchoolDay: null,
    runDate: today,
  };
}

test('fails the run when a source that worked last run fails now', () => {
  const outcome = decideRunOutcome({
    previousStatus: statusWith({}),
    status: statusWith({ school: failing('HTTP 500') }),
    warnings: [],
  });
  assert.equal(outcome.exitCode, 1);
  assert.deepEqual(outcome.annotations, [
    '::error::school started failing, previous data kept: HTTP 500',
  ]);
});

test('warns without failing when a source keeps failing', () => {
  const outcome = decideRunOutcome({
    previousStatus: statusWith({ dayLetters: failing('HTTP 403') }),
    status: statusWith({ dayLetters: failing('HTTP 403') }),
    warnings: [],
  });
  assert.equal(outcome.exitCode, 0);
  assert.deepEqual(outcome.annotations, [
    '::warning::dayLetters still failing, last worked 2026-11-30: HTTP 403',
  ]);
});

test('warns without failing when a source fails on the first run with no status file', () => {
  const outcome = decideRunOutcome({
    previousStatus: null,
    status: statusWith({ dayLetters: { lastSuccessAt: null, lastFailureReason: 'HTTP 403' } }),
    warnings: [],
  });
  assert.equal(outcome.exitCode, 0);
  assert.deepEqual(outcome.annotations, [
    '::warning::dayLetters still failing, last worked never: HTTP 403',
  ]);
});

test('passes quietly when every source works', () => {
  const outcome = decideRunOutcome({
    previousStatus: statusWith({}),
    status: statusWith({}),
    warnings: [],
  });
  assert.equal(outcome.exitCode, 0);
  assert.deepEqual(outcome.annotations, []);
});

test('fails the run when letters cover fewer than 30 days ahead', () => {
  const outcome = decideRunOutcome({
    previousStatus: statusWith({}),
    status: { ...statusWith({}), lettersCoverThrough: '2027-01-18' },
    warnings: [],
  });
  assert.equal(outcome.exitCode, 1);
  assert.deepEqual(outcome.annotations, [
    '::error::day letters cover only through 2027-01-18, fewer than 30 days ahead',
  ]);
});

test('passes when letters cover exactly 30 days ahead', () => {
  const outcome = decideRunOutcome({
    previousStatus: statusWith({}),
    status: { ...statusWith({}), lettersCoverThrough: '2027-01-19' },
    warnings: [],
  });
  assert.equal(outcome.exitCode, 0);
});

test('fails the run when no letters are published at all', () => {
  const outcome = decideRunOutcome({
    previousStatus: null,
    status: { ...statusWith({}), lettersCoverThrough: null },
    warnings: [],
  });
  assert.equal(outcome.exitCode, 1);
  assert.deepEqual(outcome.annotations, ['::error::no day letters are published']);
});

test('warns without failing when letters were already short of 30 days last run', () => {
  const outcome = decideRunOutcome({
    previousStatus: { ...statusWith({}), lettersCoverThrough: '2027-01-18' },
    status: { ...statusWith({}), lettersCoverThrough: '2027-01-18' },
    warnings: [],
  });
  assert.equal(outcome.exitCode, 0);
  assert.deepEqual(outcome.annotations, [
    '::warning::day letters cover only through 2027-01-18, fewer than 30 days ahead',
  ]);
});

test('fails the run when unchanged letters fall short because a new day began', () => {
  const outcome = decideRunOutcome({
    previousStatus: { ...statusWith({}), lettersCoverThrough: '2027-01-18', runDate: '2026-12-19' },
    status: { ...statusWith({}), lettersCoverThrough: '2027-01-18' },
    warnings: [],
  });
  assert.equal(outcome.exitCode, 1);
  assert.deepEqual(outcome.annotations, [
    '::error::day letters cover only through 2027-01-18, fewer than 30 days ahead',
  ]);
});

test('warns without failing when no letters were published last run either', () => {
  const outcome = decideRunOutcome({
    previousStatus: { ...statusWith({}), lettersCoverThrough: null },
    status: { ...statusWith({}), lettersCoverThrough: null },
    warnings: [],
  });
  assert.equal(outcome.exitCode, 0);
  assert.deepEqual(outcome.annotations, ['::warning::no day letters are published']);
});

test('fails the run when letters are short and the earlier status file has no run date', () => {
  const earlierStatusWithoutRunDate = {
    sources: statusWith({}).sources,
    lettersCoverThrough: '2027-01-18',
  } as StatusFile;
  const outcome = decideRunOutcome({
    previousStatus: earlierStatusWithoutRunDate,
    status: { ...statusWith({}), lettersCoverThrough: '2027-01-18' },
    warnings: [],
  });
  assert.equal(outcome.exitCode, 1);
});

test('turns parser warnings into warning annotations without failing', () => {
  const outcome = decideRunOutcome({
    previousStatus: statusWith({}),
    status: statusWith({}),
    warnings: ['school: skipped 1 event with unknown time zone Mars/Olympus_Mons'],
  });
  assert.equal(outcome.exitCode, 0);
  assert.deepEqual(outcome.annotations, [
    '::warning::school: skipped 1 event with unknown time zone Mars/Olympus_Mons',
  ]);
});

test('escapes line breaks and percent signs so a reason stays on one annotation line', () => {
  const outcome = decideRunOutcome({
    previousStatus: statusWith({}),
    status: statusWith({ school: failing('Command failed\n100% broken') }),
    warnings: [],
  });
  assert.deepEqual(outcome.annotations, [
    '::error::school started failing, previous data kept: Command failed%0A100%25 broken',
  ]);
});

test('treats a malformed earlier status file as no earlier status', () => {
  const outcome = decideRunOutcome({
    previousStatus: {} as StatusFile,
    status: statusWith({ school: failing('HTTP 500') }),
    warnings: [],
  });
  assert.equal(outcome.exitCode, 0);
});
