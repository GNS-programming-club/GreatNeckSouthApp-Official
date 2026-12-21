import { addDays, fromIsoDate, toIsoDate, type DayLetter, type DayLetters } from './day-letters.ts';

export type EveningReminder = {
  schoolDate: string;
  fireAt: Date;
  title: string;
  body: string;
};

export type EveningReminderInput = {
  now: Date;
  letters: DayLetters | null;
  days: number;
};

const REMINDER_HOUR = 20;
const SCHEDULE_BODY = 'Check your schedule in the app';
const KEEP_COMING_BODY = 'Open the app to keep these reminders coming';

function articleFor(letter: DayLetter): string {
  return letter === 'A' ? 'an' : 'a';
}

export function planEveningReminders({
  now,
  letters,
  days,
}: EveningReminderInput): EveningReminder[] {
  if (!letters) {
    return [];
  }

  const todayIso = toIsoDate(now);
  const reminders: EveningReminder[] = [];

  for (let offset = 1; offset <= days; offset++) {
    const schoolDate = addDays(todayIso, offset);
    const letter = letters[schoolDate];

    if (!letter) {
      continue;
    }

    const fireAt = fromIsoDate(addDays(schoolDate, -1));

    fireAt.setHours(REMINDER_HOUR, 0, 0, 0);

    if (fireAt <= now) {
      continue;
    }

    reminders.push({
      schoolDate,
      fireAt,
      title: `Tomorrow is ${articleFor(letter)} ${letter} day`,
      body: SCHEDULE_BODY,
    });
  }

  const lastReminder = reminders.at(-1);

  if (lastReminder) {
    lastReminder.body = KEEP_COMING_BODY;
  }

  return reminders;
}

export type NotificationPermission = {
  granted: boolean;
  status: string;
};

export function isNotificationPermissionBlocked(permission: NotificationPermission): boolean {
  return !permission.granted && permission.status === 'denied';
}
