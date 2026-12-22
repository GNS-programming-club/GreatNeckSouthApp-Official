export type SkeletonList = {
  storageKey: string;
  fallback: number;
  maximum: number;
};

export type PlaceholderRows = {
  rows: number;
  overflows: boolean;
};

export const HOME_EVENTS_ROWS: SkeletonList = {
  storageKey: 'skeletonRows.homeEvents',
  fallback: 2,
  maximum: 6,
};

export const HOME_LUNCH_ROWS: SkeletonList = {
  storageKey: 'skeletonRows.homeLunch',
  fallback: 3,
  maximum: 3,
};

export const ANNOUNCEMENT_ROWS: SkeletonList = {
  storageKey: 'skeletonRows.announcements',
  fallback: 5,
  maximum: 3,
};

export const AGENDA_LUNCH_ROWS: SkeletonList = {
  storageKey: 'skeletonRows.agendaLunch',
  fallback: 3,
  maximum: 8,
};

export const AGENDA_EVENTS_ROWS: SkeletonList = {
  storageKey: 'skeletonRows.agendaEvents',
  fallback: 2,
  maximum: 6,
};

export const AGENDA_HOLIDAYS_ROWS: SkeletonList = {
  storageKey: 'skeletonRows.agendaHolidays',
  fallback: 0,
  maximum: 3,
};

function rememberedCount(stored: string | null): number | null {
  if (stored === null || !/^\d+$/.test(stored)) {
    return null;
  }

  return Number(stored);
}

export function placeholderRows(stored: string | null, list: SkeletonList): PlaceholderRows {
  const count = rememberedCount(stored) ?? list.fallback;

  return {
    rows: Math.min(count, list.maximum),
    overflows: count > list.maximum,
  };
}

export function sampleRows<Sample>(count: number, samples: readonly Sample[]): Sample[] {
  return Array.from({ length: count }, (_, index) => samples[index % samples.length]);
}

export type EventSample = {
  time: string;
  title: string;
  location: string;
};

export const LUNCH_SAMPLES = [
  'Breaded Chicken Poppers',
  'Garden Salad',
  'Fresh Fruit Cup',
  'Marinara Dipping Cup',
  'Chicken Fajita Strips',
  'Steamed Broccoli',
];

export const EVENT_SAMPLES: EventSample[] = [
  { time: '2:45 PM', title: 'Research Round Tables', location: 'Library' },
  { time: '7:00 PM', title: 'Winter Concert II', location: 'Auditorium' },
];

export const HOLIDAY_SAMPLES = ['Winter Recess'];

export const ANNOUNCEMENT_SAMPLES = [
  'Congratulations to the varsity gymnastics team on two new personal records at yesterday’s meet against Cold Spring Harbor!',
  'Interested in helping local wildlife?',
  'Seniors: your guidance counselor should have all January 1st college application forms by now. Please submit your transcript release form.',
];
