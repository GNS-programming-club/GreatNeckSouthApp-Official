import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isNotificationPermissionBlocked, planEveningReminders } from './reminders.ts';

const letters = {
  '2030-09-03': 'A',
  '2030-09-04': 'B',
  '2030-09-06': 'A',
  '2030-09-16': 'B',
} as const;

test('schedules a reminder at 8 PM the evening before each lettered day', () => {
  const reminders = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters,
    days: 7,
  });

  assert.deepEqual(
    reminders.map((reminder) => reminder.fireAt),
    [new Date(2030, 8, 2, 20, 0), new Date(2030, 8, 3, 20, 0), new Date(2030, 8, 5, 20, 0)]
  );
});

test('titles each reminder with the next day letter', () => {
  const [reminder] = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters,
    days: 1,
  });

  assert.equal(reminder.title, 'Tomorrow is an A day');
});

test('skips a reminder whose evening has already passed', () => {
  const reminders = planEveningReminders({
    now: new Date(2030, 8, 2, 21, 0),
    letters,
    days: 7,
  });

  assert.equal(reminders[0].schoolDate, '2030-09-04');
});

test('leaves out lettered days beyond the planning window', () => {
  const reminders = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters,
    days: 7,
  });

  assert.equal(
    reminders.some((reminder) => reminder.schoolDate === '2030-09-16'),
    false
  );
});

test('points each reminder before the last to the schedule in the app', () => {
  const [firstReminder] = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters,
    days: 7,
  });

  assert.equal(firstReminder.body, 'Check your schedule in the app');
});

test('asks the student to open the app on the last planned evening', () => {
  const reminders = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters,
    days: 7,
  });

  assert.equal(reminders[2].schoolDate, '2030-09-06');
  assert.equal(reminders[2].body, 'Open the app to keep these reminders coming');
});

test('asks the student to open the app on the last evening before the letters run out', () => {
  const reminders = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters: { '2030-09-03': 'A', '2030-09-04': 'B' },
    days: 14,
  });

  assert.equal(reminders[1].schoolDate, '2030-09-04');
  assert.equal(reminders[1].body, 'Open the app to keep these reminders coming');
});

test('keeps the day letter in the title of the last planned reminder', () => {
  const reminders = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters: { '2030-09-03': 'A', '2030-09-04': 'B' },
    days: 14,
  });

  assert.equal(reminders[1].title, 'Tomorrow is a B day');
});

test('plans nothing before the day letters have loaded', () => {
  const reminders = planEveningReminders({
    now: new Date(2030, 8, 2, 9, 0),
    letters: null,
    days: 7,
  });

  assert.deepEqual(reminders, []);
});

test('treats notifications turned off in phone settings as blocked', () => {
  assert.equal(isNotificationPermissionBlocked({ granted: false, status: 'denied' }), true);
});

test('treats notifications allowed in phone settings as not blocked', () => {
  assert.equal(isNotificationPermissionBlocked({ granted: true, status: 'granted' }), false);
});

test('treats notifications the student has not been asked about yet as not blocked', () => {
  assert.equal(isNotificationPermissionBlocked({ granted: false, status: 'undetermined' }), false);
});
