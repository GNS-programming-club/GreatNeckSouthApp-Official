import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createDataOverride } from './data-override.ts';

test('new override leaves school data and lunch normal', () => {
  const dataOverride = createDataOverride();

  assert.equal(dataOverride.get().schoolData, 'normal');
  assert.equal(dataOverride.get().lunch, 'normal');
});

test('forcing school data to fail leaves lunch normal', () => {
  const dataOverride = createDataOverride();

  dataOverride.set('schoolData', 'failed');

  assert.equal(dataOverride.get().schoolData, 'failed');
  assert.equal(dataOverride.get().lunch, 'normal');
});

test('forcing lunch to load leaves school data normal', () => {
  const dataOverride = createDataOverride();

  dataOverride.set('lunch', 'loading');

  assert.equal(dataOverride.get().lunch, 'loading');
  assert.equal(dataOverride.get().schoolData, 'normal');
});

test('switching back to normal ends the forced state', () => {
  const dataOverride = createDataOverride();

  dataOverride.set('lunch', 'failed');
  dataOverride.set('lunch', 'normal');

  assert.equal(dataOverride.get().lunch, 'normal');
});

test('changing a setting tells every subscriber', () => {
  const dataOverride = createDataOverride();
  let firstCalls = 0;
  let secondCalls = 0;

  dataOverride.subscribe(() => {
    firstCalls += 1;
  });
  dataOverride.subscribe(() => {
    secondCalls += 1;
  });
  dataOverride.set('schoolData', 'loading');

  assert.equal(firstCalls, 1);
  assert.equal(secondCalls, 1);
});

test('setting the value already in place tells no subscriber', () => {
  const dataOverride = createDataOverride();
  let calls = 0;

  dataOverride.subscribe(() => {
    calls += 1;
  });
  dataOverride.set('schoolData', 'normal');

  assert.equal(calls, 0);
});

test('unsubscribed listener hears no later changes', () => {
  const dataOverride = createDataOverride();
  let calls = 0;

  const unsubscribe = dataOverride.subscribe(() => {
    calls += 1;
  });

  unsubscribe();
  dataOverride.set('lunch', 'failed');

  assert.equal(calls, 0);
});

test('reading twice without a change returns the same snapshot', () => {
  const dataOverride = createDataOverride();

  dataOverride.set('lunch', 'loading');

  assert.equal(dataOverride.get(), dataOverride.get());
});

test('a change produces a new snapshot', () => {
  const dataOverride = createDataOverride();
  const before = dataOverride.get();

  dataOverride.set('lunch', 'loading');

  assert.notEqual(dataOverride.get(), before);
});
