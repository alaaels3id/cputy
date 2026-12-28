/** When the scheduled scan is due. Pure functions, in the computer's local time. */
import type { ScanSchedule } from '../types';

export const DEFAULT_SCHEDULE: ScanSchedule = { frequency: 'off', weekday: 0, hour: 10 };

const isWholeNumber = (value: unknown, max: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

/** Keeps the known settings with valid values, and `current` for the rest. */
export function withScheduleChanges(current: ScanSchedule, changes: unknown): ScanSchedule {
  const { frequency, weekday, hour } = (changes && typeof changes === 'object' ? changes : {}) as Record<string, unknown>;
  return {
    frequency: frequency === 'off' || frequency === 'daily' || frequency === 'weekly' ? frequency : current.frequency,
    weekday: isWholeNumber(weekday, 6) ? weekday : current.weekday,
    hour: isWholeNumber(hour, 23) ? hour : current.hour,
  };
}

/** The first scheduled time after `after`, or null when the schedule is off. */
export function nextRunAfter({ frequency, weekday, hour }: ScanSchedule, after: number): number | null {
  if (frequency === 'off') return null;
  const next = new Date(after);
  next.setHours(hour, 0, 0, 0);
  if (frequency === 'weekly') next.setDate(next.getDate() + ((weekday - next.getDay() + 7) % 7));
  if (next.getTime() <= after) {
    next.setDate(next.getDate() + (frequency === 'weekly' ? 7 : 1));
    // The hour can have moved when daylight saving time starts or ends in between.
    next.setHours(hour, 0, 0, 0);
  }
  return next.getTime();
}
