import { useMemo } from 'react';

import { getMenuItemsForDay } from '@/api/daily-menu';
import { useMonthMenu } from '@/components/calendar/use-month-menu';
import { useTodayIso } from '@/hooks/use-today-iso';

type TodayLunch = {
  items: string[] | null;
  hasError: boolean;
  retry: () => void;
};

export function useTodayLunch(): TodayLunch {
  const todayIso = useTodayIso();
  const [year, month, day] = todayIso.split('-').map(Number);
  const { menu, loading, error, reload } = useMonthMenu(year, month);

  const items = useMemo(() => {
    if (menu === null) {
      return loading || error ? null : [];
    }

    if (menu.month !== month || menu.year !== year) {
      return [];
    }

    return getMenuItemsForDay(menu, day);
  }, [menu, loading, error, year, month, day]);

  return { items, hasError: error, retry: reload };
}
