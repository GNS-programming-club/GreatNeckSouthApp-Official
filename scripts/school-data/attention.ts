export type AttentionFacts = {
  runDate: string;
  lettersCoverThrough: string | null;
  disagreeingDates: string[];
  unconfirmedFirstSchoolDay: string | null;
  missingSchoolYear: string | null;
  rejectedRepositoryPdf: string | null;
};

export const ATTENTION_HEADING = '## The A/B day letters need human attention';
export const SCHEDULE_PAGE_URL = 'https://shs.greatneck.k12.ny.us/ab-schedule';
export const REPOSITORY_PDF_PATH = 'school-data-sources/ab-schedule.pdf';

const MINIMUM_DAYS_OF_LETTERS_AHEAD = 30;
const MILLISECONDS_PER_DAY = 86_400_000;
const SCHOOL_YEAR_CHECK_STARTS = '09-01';
const SCHOOL_YEAR_CHECK_ENDS = '06-15';
const LETTERS_NEEDED_BY_YEAR_END = '06-01';
const MAXIMUM_LISTED_DATES = 20;

function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MILLISECONDS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

function isDuringSchoolYear(date: string): boolean {
  const monthAndDay = date.slice(5);

  return monthAndDay >= SCHOOL_YEAR_CHECK_STARTS || monthAndDay <= SCHOOL_YEAR_CHECK_ENDS;
}

function lettersNeededThrough(runDate: string): string {
  const year = Number(runDate.slice(0, 4));
  const endYear = runDate.slice(5) >= SCHOOL_YEAR_CHECK_STARTS ? year + 1 : year;
  const thirtyDaysAhead = shiftDate(runDate, MINIMUM_DAYS_OF_LETTERS_AHEAD);
  const yearEndTarget = `${endYear}-${LETTERS_NEEDED_BY_YEAR_END}`;

  return thirtyDaysAhead < yearEndTarget ? thirtyDaysAhead : yearEndTarget;
}

function coverageProblem(facts: AttentionFacts): string | null {
  if (!isDuringSchoolYear(facts.runDate)) {
    return null;
  }

  if (!facts.lettersCoverThrough) {
    return 'No A/B day letters are published; the app cannot show whether today is an A day or a B day.';
  }

  if (facts.lettersCoverThrough < lettersNeededThrough(facts.runDate)) {
    return `The A/B day are only valid up until ${facts.lettersCoverThrough}, which is fewer than ${MINIMUM_DAYS_OF_LETTERS_AHEAD} days ahead.`;
  }

  return null;
}

function listDates(dates: string[]): string {
  const listed = dates.slice(0, MAXIMUM_LISTED_DATES).join(', ');
  const unlistedCount = dates.length - MAXIMUM_LISTED_DATES;

  return unlistedCount > 0 ? `${listed} and ${unlistedCount} more` : listed;
}

function problemsIn(facts: AttentionFacts): string[] {
  const problems: string[] = [];
  const coverage = coverageProblem(facts);

  if (coverage) {
    problems.push(coverage);
  }

  if (facts.rejectedRepositoryPdf) {
    problems.push(
      `The uploaded \`${REPOSITORY_PDF_PATH}\` could not be used: ${facts.rejectedRepositoryPdf}. Replace it with the current schedule PDF.`
    );
  }

  if (facts.disagreeingDates.length > 0) {
    problems.push(
      `The schedule PDF and the school calendar disagree about these upcoming dates: ${listDates(facts.disagreeingDates)}. The app is using the PDF's letters. If the PDF is out of date (for example after a snow day), please replace it with the current one.`
    );
  }

  if (facts.unconfirmedFirstSchoolDay) {
    problems.push(
      `This school year's letters were computed from ${facts.unconfirmedFirstSchoolDay}, which is the first day of school found in the district calendar, starting with an A day. Nobody has confirmed this assumption using the official schedule.`
    );
  }

  if (facts.missingSchoolYear) {
    problems.push(
      `There are no letters for the ${facts.missingSchoolYear} school year: the district calendar does not show a first day of school yet, meaning that the action cannot properly count A and B days.`
    );
  }

  return problems;
}

export function describeAttention(facts: AttentionFacts): string | null {
  const problems = problemsIn(facts);

  if (problems.length === 0) {
    return null;
  }

  return [
    ATTENTION_HEADING,
    '',
    'The hourly "Publish school data" job could not decide the A/B day letters.',
    '',
    '### What is wrong',
    '',
    ...problems.map((problem) => `- ${problem}`),
    '',
    '### How to fix it',
    '',
    `1. Open ${SCHEDULE_PAGE_URL} in a web browser.`,
    "2. Download the A/B schedule PDF for the current school year. If next year's schedule is not posted yet, please wait and check again in a few days.",
    `3. In this repository on GitHub, switch to the \`master\` branch, open the \`school-data-sources\` folder, choose "Add file" --> "Upload files", and upload the PDF named exactly \`ab-schedule.pdf\` (replace the old one in the event that there is one). The full path must be \`${REPOSITORY_PDF_PATH}\`.`,
    '4. Commit the upload to `master`.',
    '',
    'The next hourly action will read the PDF and close this issue autonomously once everything is done. To run the action sooner, open the Actions tab, choose "Publish school data", and then select "Run workflow".',
    '',
    'See `school-data-sources/README.md` for an explanation of how the job works.',
    '',
  ].join('\n');
}
