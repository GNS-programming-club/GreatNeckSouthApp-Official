import { useMemo } from 'react';

import { useDayStatus, useSchoolData } from '@/contexts/school-data-context';
import type { DayLetter, DayStatus } from '@/lib/day-letters';
import { nextOpenSchoolDay, resolveSchoolDay } from '@/lib/school-day';

export function useSchoolDay(isoDate: string): DayStatus {
  const dayStatus = useDayStatus(isoDate);
  const { calendar } = useSchoolData();

  return useMemo(
    () => resolveSchoolDay(isoDate, dayStatus, calendar?.events ?? []),
    [isoDate, dayStatus, calendar]
  );
}

export function useNextOpenSchoolDay(isoDate: string): { date: string; letter: DayLetter } | null {
  const { dayLetters, calendar } = useSchoolData();

  return useMemo(
    () => nextOpenSchoolDay(isoDate, dayLetters, calendar?.events ?? []),
    [isoDate, dayLetters, calendar]
  );
}
