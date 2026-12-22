type MenuCacheOptions<Menu> = {
  load: (year: number, month: number) => Promise<Menu | null>;
  now: () => number;
  emptyResultLifetimeMilliseconds: number;
};

type MenuCacheEntry<Menu> = {
  pending: Promise<Menu | null>;
  emptySince: number | null;
};

export function createMenuCache<Menu>(
  options: MenuCacheOptions<Menu>
): (year: number, month: number) => Promise<Menu | null> {
  const entries = new Map<string, MenuCacheEntry<Menu>>();

  const isExpired = (entry: MenuCacheEntry<Menu>) =>
    entry.emptySince !== null &&
    options.now() - entry.emptySince >= options.emptyResultLifetimeMilliseconds;

  return (year, month) => {
    const key = `${year}-${month}`;
    const cached = entries.get(key);

    if (cached && !isExpired(cached)) {
      return cached.pending;
    }

    const entry: MenuCacheEntry<Menu> = {
      pending: options.load(year, month).then(
        (menu) => {
          if (menu === null) {
            entry.emptySince = options.now();
          }

          return menu;
        },
        (error: unknown) => {
          if (entries.get(key) === entry) {
            entries.delete(key);
          }

          throw error;
        }
      ),
      emptySince: null,
    };

    entries.set(key, entry);

    return entry.pending;
  };
}

type SavedMenuCopy<Menu> = {
  read: () => Promise<Menu | null>;
  write: (menu: Menu) => Promise<void>;
};

type SavedMonthMenu = {
  year: number;
  month: number;
  days: { day: number; items: { name: string }[] }[];
};

const SAVED_MENU_KEY_PREFIX = 'dailyMenu:';

export function savedMenuKey(year: number, month: number): string {
  return `${SAVED_MENU_KEY_PREFIX}${year}-${month}`;
}

export async function loadMenuOrSavedCopy<Menu>(
  loadFresh: () => Promise<Menu | null>,
  savedCopy: SavedMenuCopy<Menu>
): Promise<Menu | null> {
  let freshMenu: Menu | null;

  try {
    freshMenu = await loadFresh();
  } catch (downloadError) {
    const savedMenu = await savedCopy.read().catch(() => null);

    if (savedMenu === null) {
      throw downloadError;
    }

    return savedMenu;
  }

  if (freshMenu !== null) {
    await savedCopy.write(freshMenu).catch(() => undefined);
  }

  return freshMenu;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSavedDay(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.day === 'number' &&
    Array.isArray(value.items) &&
    value.items.every((item) => isRecord(item) && typeof item.name === 'string')
  );
}

export function parseSavedMenu<Menu extends SavedMonthMenu = SavedMonthMenu>(
  raw: string | null,
  year: number,
  month: number
): Menu | null {
  if (raw === null) {
    return null;
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const isWantedMonth =
    isRecord(parsed) &&
    parsed.year === year &&
    parsed.month === month &&
    Array.isArray(parsed.days) &&
    parsed.days.every(isSavedDay);

  return isWantedMonth ? (parsed as Menu) : null;
}
