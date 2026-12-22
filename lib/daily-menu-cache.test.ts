import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createMenuCache,
  loadMenuOrSavedCopy,
  parseSavedMenu,
  savedMenuKey,
} from './daily-menu-cache.ts';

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

test('names the saved copy of a month after its year and month', () => {
  assert.equal(savedMenuKey(2030, 10), 'dailyMenu:2030-10');
});

test('prefers a freshly downloaded menu over the saved copy', async () => {
  const menu = await loadMenuOrSavedCopy(async () => 'fresh menu', {
    read: async () => 'saved menu',
    write: async () => undefined,
  });

  assert.equal(menu, 'fresh menu');
});

test('saves a freshly downloaded menu on the phone', async () => {
  let savedMenu: string | null = null;

  await loadMenuOrSavedCopy(async () => 'fresh menu', {
    read: async () => null,
    write: async (menu) => {
      savedMenu = menu;
    },
  });

  assert.equal(savedMenu, 'fresh menu');
});

test('does not overwrite the saved copy when no menu is posted', async () => {
  let writeCount = 0;

  await loadMenuOrSavedCopy(async () => null, {
    read: async () => 'saved menu',
    write: async () => {
      writeCount += 1;
    },
  });

  assert.equal(writeCount, 0);
});

test('shows the saved copy when the download fails', async () => {
  const menu = await loadMenuOrSavedCopy(
    async () => {
      throw new Error('network down');
    },
    { read: async () => 'saved menu', write: async () => undefined }
  );

  assert.equal(menu, 'saved menu');
});

test('reports the download failure when nothing is saved', async () => {
  await assert.rejects(
    loadMenuOrSavedCopy(
      async () => {
        throw new Error('network down');
      },
      { read: async () => null, write: async () => undefined }
    ),
    /network down/
  );
});

test('reports the download failure when the saved copy cannot be read', async () => {
  await assert.rejects(
    loadMenuOrSavedCopy(
      async () => {
        throw new Error('network down');
      },
      {
        read: async () => {
          throw new Error('storage broken');
        },
        write: async () => undefined,
      }
    ),
    /network down/
  );
});

test('still returns the fresh menu when saving it fails', async () => {
  const menu = await loadMenuOrSavedCopy(async () => 'fresh menu', {
    read: async () => null,
    write: async () => {
      throw new Error('storage full');
    },
  });

  assert.equal(menu, 'fresh menu');
});

test('reads back a saved month menu', () => {
  const saved = JSON.stringify({
    year: 2030,
    month: 10,
    days: [{ day: 3, items: [{ name: 'Pizza' }] }],
  });

  assert.equal(parseSavedMenu(saved, 2030, 10)?.days[0].items[0].name, 'Pizza');
});

test('ignores a missing saved menu', () => {
  assert.equal(parseSavedMenu(null, 2030, 10), null);
});

test('ignores a saved menu that is not valid JSON', () => {
  assert.equal(parseSavedMenu('{not json', 2030, 10), null);
});

test('ignores a saved menu for a different month', () => {
  const saved = JSON.stringify({ year: 2030, month: 9, days: [] });

  assert.equal(parseSavedMenu(saved, 2030, 10), null);
});

test('ignores a saved menu whose days are malformed', () => {
  const saved = JSON.stringify({ year: 2030, month: 10, days: [{ day: 3, items: [{}] }] });

  assert.equal(parseSavedMenu(saved, 2030, 10), null);
});
