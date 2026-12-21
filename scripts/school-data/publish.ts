import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
  buildOutputs,
  hasContentChanged,
  type AnnouncementsFile,
  type CalendarFile,
  type DayLettersFile,
  type SchedulePdfCandidate,
  type SchedulePdfText,
  type SourceSlides,
  type SourceText,
  type StatusFile,
} from './build-outputs.ts';
import { REPOSITORY_PDF_PATH } from './attention.ts';
import {
  chooseSchedulePdfSource,
  findSchedulePdfUrl,
  isAllowedSchedulePdfUrl,
} from './day-letters.ts';
import { readBodyWithinLimit } from './download.ts';
import { decideRunOutcome } from './run-outcome.ts';
import { extractSlideText, readSlideXmlFromPptx } from './slides.ts';

const CALENDAR_FEED_URL =
  'https://shs.greatneck.k12.ny.us/fs/calendar-manager/events.ics?calendar_ids[]=';
const SOURCE_URLS = {
  school: `${CALENDAR_FEED_URL}11`,
  holiday: `${CALENDAR_FEED_URL}58`,
  district: `${CALENDAR_FEED_URL}53`,
};
const ANNOUNCEMENTS_DECK_URL =
  'https://docs.google.com/presentation/d/1SUIhXFy_Sl0eaCF-TgDycv273qTtNZpgEAQQbZ_k7Cg';
const CLUBS_FILE_URL = new URL('../../assets/data/club.json', import.meta.url);
const REPOSITORY_PDF_FILE = fileURLToPath(new URL(`../../${REPOSITORY_PDF_PATH}`, import.meta.url));
const SCHEDULE_PAGE_URL = 'https://shs.greatneck.k12.ny.us/ab-schedule';
const FETCH_TIMEOUT_MILLISECONDS = 20_000;
const USER_AGENT =
  'gns-school-data-pipeline (+https://github.com/GNS-programming-club/GreatNeckSouthApp-Official)';
const MAXIMUM_TEXT_BYTES = 10 * 1024 * 1024;
const MAXIMUM_PDF_BYTES = 20 * 1024 * 1024;
const MAXIMUM_PPTX_BYTES = 50 * 1024 * 1024;
const CALENDAR_FILE_NAME = 'calendar.json';
const ANNOUNCEMENTS_FILE_NAME = 'announcements.json';
const DAY_LETTERS_FILE_NAME = 'day-letters.json';
const STATUS_FILE_NAME = 'status.json';
const runCommand = promisify(execFile);

function request(url: string): Promise<Response> {
  return fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MILLISECONDS),
  });
}

async function fetchSource(url: string): Promise<SourceText> {
  try {
    const response = await request(url);

    if (!response.ok) {
      return { ok: false, reason: `HTTP ${response.status}` };
    }

    const body = await readBodyWithinLimit(response, MAXIMUM_TEXT_BYTES);

    return { ok: true, text: new TextDecoder().decode(body) };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

async function fetchAnnouncementSlides(): Promise<SourceSlides> {
  try {
    const response = await request(`${ANNOUNCEMENTS_DECK_URL}/export/pptx`);

    if (!response.ok) {
      return { ok: false, reason: `HTTP ${response.status}` };
    }

    const pptx = await readBodyWithinLimit(response, MAXIMUM_PPTX_BYTES);

    return { ok: true, slides: readSlideXmlFromPptx(pptx).map(extractSlideText) };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

async function readClubNames(): Promise<string[]> {
  const clubs = JSON.parse(await readFile(CLUBS_FILE_URL, 'utf8')) as { title: string }[];

  return clubs.map((club) => club.title);
}

async function findSchedulePdfAddress(): Promise<{ url: string } | { reason: string }> {
  const source = chooseSchedulePdfSource(process.env.AB_SCHEDULE_PDF_URL);

  if (source.kind === 'direct') {
    return { url: source.url };
  }

  if (source.kind === 'refused') {
    return { reason: source.reason };
  }

  const page = await fetchSource(SCHEDULE_PAGE_URL);

  if (!page.ok) {
    return { reason: `schedule page ${page.reason}` };
  }

  const pdfUrl = findSchedulePdfUrl(page.text, SCHEDULE_PAGE_URL);

  return pdfUrl ? { url: pdfUrl } : { reason: 'no schedule PDF link on the page' };
}

async function fetchSchedulePdf(): Promise<SchedulePdfText> {
  const address = await findSchedulePdfAddress();

  if ('reason' in address) {
    return { ok: false, reason: address.reason };
  }

  const workDirectory = await mkdtemp(join(tmpdir(), 'ab-schedule-'));

  try {
    const response = await request(address.url);

    if (!response.ok) {
      return { ok: false, reason: `schedule PDF HTTP ${response.status}` };
    }

    if (!isAllowedSchedulePdfUrl(response.url)) {
      await response.body?.cancel();

      return { ok: false, reason: 'schedule PDF redirected off the school hosts' };
    }

    const pdfPath = join(workDirectory, 'schedule.pdf');
    await writeFile(pdfPath, await readBodyWithinLimit(response, MAXIMUM_PDF_BYTES));

    return await convertSchedulePdf(pdfPath);
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  } finally {
    await rm(workDirectory, { recursive: true, force: true });
  }
}

async function convertSchedulePdf(pdfPath: string): Promise<SchedulePdfText> {
  const [wordBoxes, drawing] = await Promise.all([
    runCommand('pdftotext', ['-bbox', '-f', '1', '-l', '1', pdfPath, '-']),
    runCommand('pdftocairo', ['-svg', '-f', '1', '-l', '1', pdfPath, '-'], {
      maxBuffer: 64 * 1024 * 1024,
    }),
  ]);

  return { ok: true, wordBoxes: wordBoxes.stdout, drawing: drawing.stdout };
}

async function readRepositorySchedulePdf(): Promise<SchedulePdfCandidate | null> {
  try {
    const { size } = await stat(REPOSITORY_PDF_FILE);

    if (size > MAXIMUM_PDF_BYTES) {
      return {
        source: 'pdf-repo',
        pdf: { ok: false, reason: `file larger than ${MAXIMUM_PDF_BYTES} bytes` },
      };
    }

    return { source: 'pdf-repo', pdf: await convertSchedulePdf(REPOSITORY_PDF_FILE) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }

    return {
      source: 'pdf-repo',
      pdf: { ok: false, reason: error instanceof Error ? error.message : String(error) },
    };
  }
}

async function collectSchedulePdfs(): Promise<SchedulePdfCandidate[]> {
  const repositoryPdf = await readRepositorySchedulePdf();
  const downloadedPdf: SchedulePdfCandidate = {
    source: process.env.AB_SCHEDULE_PDF_URL?.trim() ? 'pdf-url' : 'pdf-page',
    pdf: await fetchSchedulePdf(),
  };

  return repositoryPdf ? [repositoryPdf, downloadedPdf] : [downloadedPdf];
}

async function writeAttentionFile(attention: string | null): Promise<void> {
  const attentionPath = process.env.ATTENTION_FILE?.trim();

  if (!attentionPath) {
    return;
  }

  await writeFile(attentionPath, attention ?? '');
  console.log(attention ? `Attention needed, wrote ${attentionPath}` : 'No attention needed');
}

async function readPreviousFile<FileShape>(path: string): Promise<FileShape | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as FileShape;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

async function writeIfChanged<FileShape extends { generatedAt: string }>(
  path: string,
  previous: FileShape | null,
  next: FileShape
): Promise<void> {
  if (hasContentChanged(previous, next)) {
    await writeFile(path, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`Wrote ${path}`);
  } else {
    console.log(`Unchanged ${path}`);
  }
}

async function writeStatusIfChanged(
  path: string,
  previous: StatusFile | null,
  next: StatusFile
): Promise<void> {
  if (JSON.stringify(previous) !== JSON.stringify(next)) {
    await writeFile(path, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`Wrote ${path}`);
  } else {
    console.log(`Unchanged ${path}`);
  }
}

async function publish(outputDirectory: string): Promise<number> {
  await mkdir(outputDirectory, { recursive: true });

  const calendarPath = join(outputDirectory, CALENDAR_FILE_NAME);
  const announcementsPath = join(outputDirectory, ANNOUNCEMENTS_FILE_NAME);
  const dayLettersPath = join(outputDirectory, DAY_LETTERS_FILE_NAME);
  const statusPath = join(outputDirectory, STATUS_FILE_NAME);

  const school = await fetchSource(SOURCE_URLS.school);
  const holiday = await fetchSource(SOURCE_URLS.holiday);
  const district = await fetchSource(SOURCE_URLS.district);
  const announcements = await fetchAnnouncementSlides();
  const schedulePdfs = await collectSchedulePdfs();
  const previous = {
    calendar: await readPreviousFile<CalendarFile>(calendarPath),
    announcements: await readPreviousFile<AnnouncementsFile>(announcementsPath),
    dayLetters: await readPreviousFile<DayLettersFile>(dayLettersPath),
    status: await readPreviousFile<StatusFile>(statusPath),
  };
  const result = buildOutputs(
    {
      school,
      holiday,
      district,
      announcements,
      announcementsDeckUrl: `${ANNOUNCEMENTS_DECK_URL}/present`,
      clubNames: await readClubNames(),
      schedulePdfs,
    },
    previous,
    new Date()
  );

  await writeIfChanged(calendarPath, previous.calendar, result.calendar);
  await writeIfChanged(announcementsPath, previous.announcements, result.announcements);

  if (result.dayLetters) {
    await writeIfChanged(dayLettersPath, previous.dayLetters, result.dayLetters);
  }

  await writeStatusIfChanged(statusPath, previous.status, result.status);
  await writeAttentionFile(result.attention);

  const outcome = decideRunOutcome({
    previousStatus: previous.status,
    status: result.status,
    warnings: result.warnings,
  });

  for (const annotation of outcome.annotations) {
    console.log(annotation);
  }

  return outcome.exitCode;
}

const outputDirectory = process.argv[2];

if (!outputDirectory) {
  console.error('Usage: publish.ts <outputDirectory>');
  process.exitCode = 2;
} else {
  process.exitCode = await publish(outputDirectory);
}
