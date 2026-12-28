/**
 * Scans on a schedule while the app is open, also with its window hidden. It only reads: it finds
 * what can be cleaned, analyzes the disk, and says so in a notification. Nothing is ever deleted.
 * A time that passed while the app was closed or the computer asleep is made up for once.
 */
import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import type { ScanSchedule, ScanScheduleStatus } from '../types';
import { DEFAULT_SCHEDULE, nextRunAfter, withScheduleChanges } from './scanSchedule';

const CHECK_EVERY_MS = 60_000;

interface SavedSchedule {
  schedule: ScanSchedule;
  /** The last run, or when the schedule was last changed: the next time is counted from it. */
  countFrom: number;
}

const file = () => path.join(app.getPath('userData'), 'scan-schedule.json');

let saved: SavedSchedule | null = null;
let timer: NodeJS.Timeout | null = null;
let isRunning = false;

function read(): SavedSchedule {
  if (saved) return saved;
  try {
    const { schedule, countFrom } = JSON.parse(fs.readFileSync(file(), 'utf8')) as Partial<SavedSchedule>;
    saved = {
      schedule: withScheduleChanges(DEFAULT_SCHEDULE, schedule),
      // A time in the future would stop the schedule, for example after the clock was corrected.
      countFrom: typeof countFrom === 'number' ? Math.min(countFrom, Date.now()) : Date.now(),
    };
  } catch {
    saved = { schedule: DEFAULT_SCHEDULE, countFrom: Date.now() };
  }
  return saved;
}

function write(next: SavedSchedule): void {
  saved = next;
  try {
    fs.writeFileSync(file(), JSON.stringify(next));
  } catch (err) {
    console.error('[CPUTY] Could not save the scan schedule:', err);
  }
}

export function getScanSchedule(): ScanScheduleStatus {
  const { schedule, countFrom } = read();
  const next = nextRunAfter(schedule, countFrom);
  // A missed time is due now.
  return { ...schedule, nextRunAt: next && Math.max(next, Date.now()) };
}

export function updateScanSchedule(changes: unknown): ScanScheduleStatus {
  write({ schedule: withScheduleChanges(read().schedule, changes), countFrom: Date.now() });
  return getScanSchedule();
}

export function startScheduledScans(scan: () => Promise<void>): void {
  timer ??= setInterval(async () => {
    const { nextRunAt } = getScanSchedule();
    if (isRunning || nextRunAt === null || nextRunAt > Date.now()) return;
    isRunning = true;
    // Counted before it runs, so a scan that crashes the app does not run again at every start.
    write({ ...read(), countFrom: Date.now() });
    try {
      await scan();
    } catch (err) {
      console.error('[CPUTY] The scheduled scan did not finish:', err);
    } finally {
      isRunning = false;
    }
  }, CHECK_EVERY_MS);
}

export function stopScheduledScans(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
