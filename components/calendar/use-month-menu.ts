import { useCallback, useEffect, useState } from 'react';

import { getParsedMenuForMonth, type ParsedMenu } from '@/api/daily-menu';

type MonthMenuState = {
  menu: ParsedMenu | null;
  loading: boolean;
  error: boolean;
  reload: () => void;
};

type LoadedMonthMenu = {
  requestKey: string;
  menu: ParsedMenu | null;
  error: boolean;
};

export function useMonthMenu(year: number, month: number): MonthMenuState {
  const [reloadCount, setReloadCount] = useState(0);
  const requestKey = `${year}-${month}-${reloadCount}`;
  const [loaded, setLoaded] = useState<LoadedMonthMenu | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadingKey = `${year}-${month}-${reloadCount}`;

    const load = async () => {
      try {
        const parsed = await getParsedMenuForMonth(year, month);

        if (cancelled) return;

        setLoaded({ requestKey: loadingKey, menu: parsed, error: false });
      } catch {
        if (cancelled) return;

        setLoaded({ requestKey: loadingKey, menu: null, error: true });
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [year, month, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  if (loaded?.requestKey !== requestKey) {
    return { menu: null, loading: true, error: false, reload };
  }

  return { menu: loaded.menu, loading: false, error: loaded.error, reload };
}
