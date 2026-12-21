import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMenuCache } from './daily-menu-cache.ts';

const FIVE_MINUTES = 5 * 60 * 1000;

test('reuses a loaded menu when the same month is asked for again', async () => {
  let loadCount = 0;
  const getMenu = createMenuCache({
    load: async () => {
      loadCount += 1;

      return 'October menu';
    },
    now: () => 0,
    emptyResultLifetimeMilliseconds: FIVE_MINUTES,
  });

  await getMenu(2030, 10);
  await getMenu(2030, 10);

  assert.equal(loadCount, 1);
});

test('loads each month separately', async () => {
  let loadCount = 0;
  const getMenu = createMenuCache({
    load: async () => {
      loadCount += 1;

      return 'a menu';
    },
    now: () => 0,
    emptyResultLifetimeMilliseconds: FIVE_MINUTES,
  });

  await getMenu(2030, 10);
  await getMenu(2030, 11);

  assert.equal(loadCount, 2);
});

test('asks the server again after a failed load', async () => {
  let loadCount = 0;
  const getMenu = createMenuCache({
    load: async () => {
      loadCount += 1;

      if (loadCount === 1) {
        throw new Error('network down');
      }

      return 'October menu';
    },
    now: () => 0,
    emptyResultLifetimeMilliseconds: FIVE_MINUTES,
  });

  await assert.rejects(getMenu(2030, 10));

  assert.equal(await getMenu(2030, 10), 'October menu');
});

test('remembers a month with no posted menu while the empty result is fresh', async () => {
  let loadCount = 0;
  let currentTime = 0;
  const getMenu = createMenuCache({
    load: async () => {
      loadCount += 1;

      return null;
    },
    now: () => currentTime,
    emptyResultLifetimeMilliseconds: FIVE_MINUTES,
  });

  await getMenu(2030, 10);
  currentTime = 60_000;
  await getMenu(2030, 10);

  assert.equal(loadCount, 1);
});

test('asks again for a month with no posted menu once the empty result expires', async () => {
  let currentTime = 0;
  let menuIsPosted = false;
  const getMenu = createMenuCache({
    load: async () => (menuIsPosted ? 'October menu' : null),
    now: () => currentTime,
    emptyResultLifetimeMilliseconds: FIVE_MINUTES,
  });

  await getMenu(2030, 10);
  menuIsPosted = true;
  currentTime = FIVE_MINUTES;

  assert.equal(await getMenu(2030, 10), 'October menu');
});

test('keeps a loaded menu long after the empty-result lifetime', async () => {
  let loadCount = 0;
  let currentTime = 0;
  const getMenu = createMenuCache({
    load: async () => {
      loadCount += 1;

      return 'October menu';
    },
    now: () => currentTime,
    emptyResultLifetimeMilliseconds: FIVE_MINUTES,
  });

  await getMenu(2030, 10);
  currentTime = 24 * 60 * 60 * 1000;
  await getMenu(2030, 10);

  assert.equal(loadCount, 1);
});
