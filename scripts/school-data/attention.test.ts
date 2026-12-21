import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ATTENTION_HEADING, describeAttention } from './attention.ts';

test('asks for nobody when letters reach well ahead and nothing is in doubt', () => {
  const attention = describeAttention({
    runDate: '2026-12-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: null,
    rejectedRepositoryPdf: null,
  });
  assert.equal(attention, null);
});

test('asks for a person when letters cover fewer than 30 days ahead during the school year', () => {
  const attention = describeAttention({
    runDate: '2026-12-20',
    lettersCoverThrough: '2027-01-15',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: null,
    rejectedRepositoryPdf: null,
  });
  assert.match(attention ?? '', /only valid up until 2027-01-15/);
});

test('asks for a person when no letters are published during the school year', () => {
  const attention = describeAttention({
    runDate: '2026-12-20',
    lettersCoverThrough: null,
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: null,
    rejectedRepositoryPdf: null,
  });
  assert.match(attention ?? '', /No A\/B day letters are published/);
});

test('accepts letters that end at the start of June in late May', () => {
  const attention = describeAttention({
    runDate: '2027-05-20',
    lettersCoverThrough: '2027-06-01',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: null,
    rejectedRepositoryPdf: null,
  });
  assert.equal(attention, null);
});

test('asks for nobody about short letters during the summer', () => {
  const attention = describeAttention({
    runDate: '2027-07-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: null,
    rejectedRepositoryPdf: null,
  });
  assert.equal(attention, null);
});

test('lists the dates where the PDF and the calendar disagree', () => {
  const attention = describeAttention({
    runDate: '2026-12-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: ['2027-01-04', '2027-01-05'],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: null,
    rejectedRepositoryPdf: null,
  });
  assert.match(attention ?? '', /2027-01-04, 2027-01-05/);
});

test('asks for confirmation of a school year counted from a guessed first day', () => {
  const attention = describeAttention({
    runDate: '2027-08-20',
    lettersCoverThrough: '2028-06-20',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: '2027-09-08',
    missingSchoolYear: null,
    rejectedRepositoryPdf: null,
  });
  assert.match(attention ?? '', /computed from 2027-09-08/);
});

test('asks for the schedule when a new school year has no letters', () => {
  const attention = describeAttention({
    runDate: '2027-07-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: '2027-28',
    rejectedRepositoryPdf: null,
  });
  assert.match(attention ?? '', /no letters for the 2027-28 school year/);
});

test('links the schedule page in the fix steps', () => {
  const attention = describeAttention({
    runDate: '2027-07-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: '2027-28',
    rejectedRepositoryPdf: null,
  });
  assert.match(attention ?? '', /https:\/\/shs\.greatneck\.k12\.ny\.us\/ab-schedule/);
});

test('names the repository path for the downloaded PDF in the fix steps', () => {
  const attention = describeAttention({
    runDate: '2027-07-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: '2027-28',
    rejectedRepositoryPdf: null,
  });
  assert.match(attention ?? '', /school-data-sources\/ab-schedule\.pdf/);
});

test('opens with the heading the issue sync looks for', () => {
  const attention = describeAttention({
    runDate: '2027-07-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: '2027-28',
    rejectedRepositoryPdf: null,
  });
  assert.match(ATTENTION_HEADING, /^## \S/);
  assert.equal(attention?.split('\n')[0], ATTENTION_HEADING);
});

test('asks for a person when the uploaded PDF cannot be used', () => {
  const attention = describeAttention({
    runDate: '2026-12-20',
    lettersCoverThrough: '2027-06-14',
    disagreeingDates: [],
    unconfirmedFirstSchoolDay: null,
    missingSchoolYear: null,
    rejectedRepositoryPdf: 'too few lettered days (12)',
  });
  assert.match(attention ?? '', /could not be used: too few lettered days \(12\)/);
});
