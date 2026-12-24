import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadStateFor } from './load-state.ts';

test('shows saved data while a fresh download is still running', () => {
  assert.equal(loadStateFor(true, 'loading', false), 'ready');
});

test('shows saved data even when the download failed', () => {
  assert.equal(loadStateFor(true, 'unavailable', false), 'ready');
});

test('shows a placeholder when nothing is saved and the download is running', () => {
  assert.equal(loadStateFor(false, 'loading', false), 'loading');
});

test('reports a failure when nothing is saved and the download failed', () => {
  assert.equal(loadStateFor(false, 'unavailable', false), 'failed');
});

test('treats a finished live download with no data as genuinely empty', () => {
  assert.equal(loadStateFor(false, 'live', false), 'ready');
});

test('reports a failure when other files downloaded but this one did not', () => {
  assert.equal(loadStateFor(false, 'cached', false), 'failed');
});

test('shows a placeholder again while a failed download is being retried', () => {
  assert.equal(loadStateFor(false, 'unavailable', true), 'loading');
});

test('shows a placeholder while retrying a file that failed when others downloaded', () => {
  assert.equal(loadStateFor(false, 'cached', true), 'loading');
});

test('keeps saved data on screen while a refresh runs', () => {
  assert.equal(loadStateFor(true, 'unavailable', true), 'ready');
});

test('keeps a genuinely empty live result on screen while a refresh runs', () => {
  assert.equal(loadStateFor(false, 'live', true), 'ready');
});
