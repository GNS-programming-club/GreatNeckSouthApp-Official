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
