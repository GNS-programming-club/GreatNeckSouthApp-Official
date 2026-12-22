import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadStateFor } from './load-state.ts';

test('shows saved data while a fresh download is still running', () => {
  assert.equal(loadStateFor(true, 'loading'), 'ready');
});

test('shows saved data even when the download failed', () => {
  assert.equal(loadStateFor(true, 'unavailable'), 'ready');
});

test('shows a placeholder when nothing is saved and the download is running', () => {
  assert.equal(loadStateFor(false, 'loading'), 'loading');
});

test('reports a failure when nothing is saved and the download failed', () => {
  assert.equal(loadStateFor(false, 'unavailable'), 'failed');
});

test('treats a finished live download with no data as genuinely empty', () => {
  assert.equal(loadStateFor(false, 'live'), 'ready');
});

test('reports a failure when other files downloaded but this one did not', () => {
  assert.equal(loadStateFor(false, 'cached'), 'failed');
});
