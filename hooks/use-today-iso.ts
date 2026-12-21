import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { appClock, easternTime } from '@/lib/clock';

const CHECK_INTERVAL_MILLISECONDS = 60 * 1000;

export function useTodayIso(): string {
  const [todayIso, setTodayIso] = useState(() => easternTime(appClock.now()).isoDate);

  useEffect(() => {
    const syncToday = () => setTodayIso(easternTime(appClock.now()).isoDate);
    const interval = setInterval(syncToday, CHECK_INTERVAL_MILLISECONDS);
    const unsubscribeFromClock = appClock.subscribe(syncToday);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncToday();
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
      unsubscribeFromClock();
    };
  }, []);

  return todayIso;
}
