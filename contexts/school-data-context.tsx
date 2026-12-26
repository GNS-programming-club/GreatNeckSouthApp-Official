import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState } from 'react-native';

import {
  dayStatusFor,
  parseDayLettersFile,
  type DayLetters,
  type DayLettersFile,
  type DayStatus,
} from '@/lib/day-letters';
import { appDataOverride } from '@/lib/data-override';
import {
  parseAnnouncementsFile,
  parseCalendarFile,
  schoolDataRetryDelay,
  type AnnouncementsFile,
  type CalendarFile,
} from '@/lib/school-data';

export type SchoolDataStatus = 'loading' | 'live' | 'cached' | 'unavailable';

type SchoolDataFiles = {
  calendar: CalendarFile | null;
  announcements: AnnouncementsFile | null;
  dayLetters: DayLettersFile | null;
};

type CheckedTimes = Record<keyof SchoolDataFiles, number | null>;

type SchoolDataValue = {
  calendar: CalendarFile | null;
  announcements: AnnouncementsFile | null;
  dayLetters: DayLetters | null;
  checkedAt: CheckedTimes;
  status: SchoolDataStatus;
  isRefreshing: boolean;
  refresh: () => Promise<void>;
};

type FileKey = keyof SchoolDataFiles;

const DATA_BASE_URL =
  'https://raw.githubusercontent.com/GNS-programming-club/greatnecksouthapp-official/data/';
const FILES: Record<FileKey, { name: string; parse: (value: unknown) => unknown }> = {
  calendar: { name: 'calendar.json', parse: parseCalendarFile },
  announcements: { name: 'announcements.json', parse: parseAnnouncementsFile },
  dayLetters: { name: 'day-letters.json', parse: parseDayLettersFile },
};
const FILE_KEYS = Object.keys(FILES) as FileKey[];
const FETCH_TIMEOUT_MILLISECONDS = 10_000;
const MINIMUM_REFRESH_GAP_MILLISECONDS = 15 * 60 * 1000;
const EMPTY_FILES: SchoolDataFiles = { calendar: null, announcements: null, dayLetters: null };
const NEVER_CHECKED: CheckedTimes = { calendar: null, announcements: null, dayLetters: null };

const SchoolDataContext = createContext<SchoolDataValue | undefined>(undefined);

function cacheKey(key: FileKey): string {
  return `schoolData_${key}_v1`;
}

function checkedAtKey(key: FileKey): string {
  return `schoolData_${key}_checkedAt`;
}

async function readCheckedAt(key: FileKey): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(checkedAtKey(key));
    const checkedAt = raw === null ? NaN : Number(raw);

    return Number.isFinite(checkedAt) ? checkedAt : null;
  } catch {
    return null;
  }
}

async function readCachedFile(key: FileKey): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(key));

    return raw ? FILES[key].parse(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

async function fetchFile(key: FileKey): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MILLISECONDS);

  try {
    const response = await fetch(`${DATA_BASE_URL}${FILES[key].name}`, {
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const parsed = FILES[key].parse(await response.json());

    if (parsed) {
      await AsyncStorage.multiSet([
        [cacheKey(key), JSON.stringify(parsed)],
        [checkedAtKey(key), String(Date.now())],
      ]).catch(() => undefined);
    }

    return parsed;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function SchoolDataProvider({ children }: { children: React.ReactNode }) {
  const [files, setFiles] = useState<SchoolDataFiles>(EMPTY_FILES);
  const [checkedAt, setCheckedAt] = useState<CheckedTimes>(NEVER_CHECKED);
  const [fetchOutcome, setFetchOutcome] = useState<'pending' | 'complete' | 'partial'>('pending');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const lastSuccessfulRefreshAt = useRef(0);
  const failedAttempts = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshInFlight = useRef<Promise<void> | null>(null);
  const isUnmounted = useRef(false);

  const cancelRetry = useCallback(() => {
    if (retryTimer.current) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
  }, []);

  const refresh = useCallback(
    function refreshSchoolData(): Promise<void> {
      if (refreshInFlight.current) {
        return refreshInFlight.current;
      }

      cancelRetry();
      setIsRefreshing(true);

      const fetchAll = async () => {
        const fetched = await Promise.all(FILE_KEYS.map(fetchFile));
        const allFetched = fetched.every((value) => value !== null);

        if (isUnmounted.current) {
          return;
        }

        setFiles((current) => {
          const next = { ...current };

          FILE_KEYS.forEach((key, index) => {
            if (fetched[index] !== null) {
              next[key] = fetched[index] as never;
            }
          });

          return next;
        });
        setCheckedAt((current) => {
          const next = { ...current };
          const fetchedAt = Date.now();

          FILE_KEYS.forEach((key, index) => {
            if (fetched[index] !== null) {
              next[key] = fetchedAt;
            }
          });

          return next;
        });
        setFetchOutcome(allFetched ? 'complete' : 'partial');

        if (allFetched) {
          lastSuccessfulRefreshAt.current = Date.now();
          failedAttempts.current = 0;

          return;
        }

        failedAttempts.current += 1;

        if (AppState.currentState === 'active') {
          retryTimer.current = setTimeout(
            refreshSchoolData,
            schoolDataRetryDelay(failedAttempts.current)
          );
        }
      };

      refreshInFlight.current = fetchAll().finally(() => {
        refreshInFlight.current = null;

        if (!isUnmounted.current) {
          setIsRefreshing(false);
        }
      });

      return refreshInFlight.current;
    },
    [cancelRetry]
  );

  useEffect(() => {
    let cancelled = false;

    isUnmounted.current = false;

    Promise.all([
      Promise.all(FILE_KEYS.map(readCachedFile)),
      Promise.all(FILE_KEYS.map(readCheckedAt)),
    ]).then(([cached, cachedCheckedAt]) => {
      if (cancelled) return;

      setCheckedAt((current) => {
        const next = { ...current };

        FILE_KEYS.forEach((key, index) => {
          if (next[key] === null) {
            next[key] = cachedCheckedAt[index];
          }
        });

        return next;
      });

      setFiles((current) => {
        const next = { ...current };

        FILE_KEYS.forEach((key, index) => {
          if (next[key] === null && cached[index] !== null) {
            next[key] = cached[index] as never;
          }
        });

        return next;
      });
      refresh();
    });

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        cancelRetry();

        return;
      }

      if (state !== 'active') {
        return;
      }

      const previousAttemptFailed = failedAttempts.current > 0;
      const isDataStale =
        Date.now() - lastSuccessfulRefreshAt.current >= MINIMUM_REFRESH_GAP_MILLISECONDS;

      if (previousAttemptFailed || isDataStale) {
        refresh();
      }
    });

    return () => {
      cancelled = true;
      isUnmounted.current = true;
      cancelRetry();
      subscription.remove();
    };
  }, [refresh, cancelRetry]);

  const hasAnyData = FILE_KEYS.some((key) => files[key] !== null);
  const status: SchoolDataStatus =
    fetchOutcome === 'pending'
      ? 'loading'
      : fetchOutcome === 'complete'
        ? 'live'
        : hasAnyData
          ? 'cached'
          : 'unavailable';

  const forcedMode = useSyncExternalStore(
    appDataOverride.subscribe,
    () => appDataOverride.get().schoolData
  );

  const value = useMemo<SchoolDataValue>(() => {
    if (forcedMode !== 'normal') {
      return {
        calendar: null,
        announcements: null,
        dayLetters: null,
        checkedAt: NEVER_CHECKED,
        status: forcedMode === 'loading' ? 'loading' : 'unavailable',
        isRefreshing,
        refresh,
      };
    }

    return {
      calendar: files.calendar,
      announcements: files.announcements,
      dayLetters: files.dayLetters?.letters ?? null,
      checkedAt,
      status,
      isRefreshing,
      refresh,
    };
  }, [forcedMode, files, checkedAt, status, isRefreshing, refresh]);

  return <SchoolDataContext.Provider value={value}>{children}</SchoolDataContext.Provider>;
}

export function useSchoolData(): SchoolDataValue {
  const context = useContext(SchoolDataContext);

  if (!context) {
    throw new Error('useSchoolData must be used within a SchoolDataProvider');
  }

  return context;
}

export function useDayStatus(isoDate: string): DayStatus {
  const { dayLetters } = useSchoolData();

  return useMemo(() => dayStatusFor(isoDate, dayLetters), [isoDate, dayLetters]);
}
