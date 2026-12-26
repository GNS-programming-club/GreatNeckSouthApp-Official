import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createCrashOverride, shouldForceCrash } from './crash-override.ts';

test('new crash override crashes no screen', () => {
  const crashOverride = createCrashOverride();

  assert.equal(crashOverride.get(), 'none');
});

test('choosing a screen to crash tells listeners', () => {
  const crashOverride = createCrashOverride();
  let notifications = 0;

  crashOverride.subscribe(() => {
    notifications += 1;
  });
  crashOverride.set('calendar');

  assert.equal(crashOverride.get(), 'calendar');
  assert.equal(notifications, 1);
});

test('choosing the screen already chosen does not tell listeners again', () => {
  const crashOverride = createCrashOverride();
  let notifications = 0;

  crashOverride.set('home');
  crashOverride.subscribe(() => {
    notifications += 1;
  });
  crashOverride.set('home');

  assert.equal(notifications, 0);
});

test('a screen in front breaks when it is the one picked', () => {
  assert.equal(shouldForceCrash({ picked: 'home', screen: 'home', isFocused: true }), true);
});

test('a screen hidden behind another waits instead of breaking', () => {
  assert.equal(shouldForceCrash({ picked: 'home', screen: 'home', isFocused: false }), false);
});

test('a screen in front stays up when another screen is picked', () => {
  assert.equal(shouldForceCrash({ picked: 'calendar', screen: 'home', isFocused: true }), false);
});
