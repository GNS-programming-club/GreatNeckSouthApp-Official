type ClockOverride = {
  fakeAnchorMilliseconds: number;
  realAnchorMilliseconds: number;
  speed: number;
};

export type Clock = {
  now: () => Date;
  override: (fakeStart: Date, speed?: number) => void;
  setSpeed: (speed: number) => void;
  clear: () => void;
  isOverridden: () => boolean;
  speed: () => number;
  subscribe: (listener: () => void) => () => void;
};

export function createClock(readRealMilliseconds: () => number): Clock {
  let activeOverride: ClockOverride | null = null;
  const listeners = new Set<() => void>();

  const notify = () => listeners.forEach((listener) => listener());

  const currentMilliseconds = () => {
    const realMilliseconds = readRealMilliseconds();

    if (!activeOverride) {
      return realMilliseconds;
    }

    const realElapsed = realMilliseconds - activeOverride.realAnchorMilliseconds;

    return activeOverride.fakeAnchorMilliseconds + realElapsed * activeOverride.speed;
  };

  return {
    now: () => new Date(currentMilliseconds()),
    override: (fakeStart, speed = 1) => {
      activeOverride = {
        fakeAnchorMilliseconds: fakeStart.getTime(),
        realAnchorMilliseconds: readRealMilliseconds(),
        speed,
      };
      notify();
    },
    setSpeed: (speed) => {
      if (!activeOverride) {
        return;
      }

      activeOverride = {
        fakeAnchorMilliseconds: currentMilliseconds(),
        realAnchorMilliseconds: readRealMilliseconds(),
        speed,
      };
      notify();
    },
    clear: () => {
      activeOverride = null;
      notify();
    },
    isOverridden: () => activeOverride !== null,
    speed: () => activeOverride?.speed ?? 1,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const appClock = createClock(() => Date.now());

export type EasternTime = {
  isoDate: string;
  weekday: number;
  secondsOfDay: number;
};

const SCHOOL_TIME_ZONE = 'America/New_York';

let easternFormatter: Intl.DateTimeFormat | null = null;

function readEasternFormatter(): Intl.DateTimeFormat {
  easternFormatter ??= new Intl.DateTimeFormat('en-US', {
    timeZone: SCHOOL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  return easternFormatter;
}

function deviceLocalTime(date: Date): EasternTime {
  const isoDate = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

  return {
    isoDate,
    weekday: date.getDay(),
    secondsOfDay: date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds(),
  };
}

export function easternTime(date: Date): EasternTime {
  let parts: Record<string, string>;

  try {
    parts = Object.fromEntries(
      readEasternFormatter()
        .formatToParts(date)
        .map((part) => [part.type, part.value])
    );
  } catch {
    return deviceLocalTime(date);
  }

  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);

  return {
    isoDate: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
    secondsOfDay: Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second),
  };
}
