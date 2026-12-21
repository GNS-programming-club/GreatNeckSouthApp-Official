import { easternTime } from './clock.ts';

const SECONDS_PER_HOUR = 3600;
const AFTERNOON_START_HOUR = 12;
const EVENING_START_HOUR = 18;

export function greetingFor(date: Date): string {
  const easternHour = Math.floor(easternTime(date).secondsOfDay / SECONDS_PER_HOUR);

  if (easternHour < AFTERNOON_START_HOUR) {
    return 'Good morning!';
  }

  if (easternHour < EVENING_START_HOUR) {
    return 'Good afternoon!';
  }

  return 'Good evening!';
}
