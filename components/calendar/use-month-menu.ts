import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { getParsedMenuForMonth, type ParsedMenu } from '@/api/daily-menu';
import { loadMenuOrSavedCopy, parseSavedMenu, savedMenuKey } from '@/lib/daily-menu-cache';
import { appDataOverride } from '@/lib/data-override';

type MonthMenuState = {
  menu: ParsedMenu | null;
  loading: boolean;
  error: boolean;
  reload: () => void;
};

type LoadedMonthMenu = {
  monthKey: string;
  reloadCount: number;
  menu: ParsedMenu | null;
  error: boolean;
};

function loadMonthMenu(year: number, month: number): Promise<ParsedMenu | null> {
  const storageKey = savedMenuKey(year, month);

  return loadMenuOrSavedCopy(() => getParsedMenuForMonth(year, month), {
    read: async () =>
      parseSavedMenu<ParsedMenu>(await AsyncStorage.getItem(storageKey), year, month),
    write: (menu) => AsyncStorage.setItem(storageKey, JSON.stringify(menu)),
  });
}

export function useMonthMenu(year: number, month: number): MonthMenuState {
  const [reloadCount, setReloadCount] = useState(0);
  const monthKey = `${year}-${month}`;
  const [loaded, setLoaded] = useState<LoadedMonthMenu | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadingMonthKey = `${year}-${month}`;

    const load = async () => {
      try {
        const menu = await loadMonthMenu(year, month);

        if (cancelled) return;

        setLoaded({ monthKey: loadingMonthKey, reloadCount, menu, error: false });
      } catch {
        if (cancelled) return;

        setLoaded({ monthKey: loadingMonthKey, reloadCount, menu: null, error: true });
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [year, month, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);
  const forcedMode = useSyncExternalStore(
    appDataOverride.subscribe,
    () => appDataOverride.get().lunch
  );

  if (forcedMode === 'loading') {
    return { menu: null, loading: true, error: false, reload };
  }

  if (forcedMode === 'failed') {
    return { menu: null, loading: false, error: true, reload };
  }

  if (loaded?.monthKey !== monthKey) {
    return { menu: null, loading: true, error: false, reload };
  }

  if (loaded.reloadCount !== reloadCount) {
    return { menu: loaded.menu, loading: true, error: false, reload };
  }

  return { menu: loaded.menu, loading: false, error: loaded.error, reload };
}
