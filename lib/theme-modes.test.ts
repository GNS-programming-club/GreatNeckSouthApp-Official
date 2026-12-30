import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isThemeMode, parseStoredThemeMode, resolveTheme } from './theme-modes.ts';

test('auto follows a dark device into the dark theme', () => {
  assert.equal(resolveTheme('auto', 'dark'), 'dark');
});

test('auto falls back to light when the device reports no scheme', () => {
  assert.equal(resolveTheme('auto', null), 'light');
});

test('a chosen theme stays put on a dark device', () => {
  assert.equal(resolveTheme('classic', 'dark'), 'classic');
});

test('the retired ember theme is no longer a theme choice', () => {
  assert.equal(isThemeMode('ember'), false);
});

test('a saved ember preference reopens in the dark theme', () => {
  assert.equal(parseStoredThemeMode('ember'), 'dark');
});

test('a saved preference for a current theme is kept', () => {
  assert.equal(parseStoredThemeMode('classic'), 'classic');
});

test('a saved unknown preference falls back to auto', () => {
  assert.equal(parseStoredThemeMode('blue'), 'auto');
});

test('no saved preference starts on auto', () => {
  assert.equal(parseStoredThemeMode(null), 'auto');
});

test('an unknown saved preference is rejected', () => {
  assert.equal(isThemeMode('blue'), false);
});
