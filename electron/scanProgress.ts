import type { WebContents } from 'electron';
import type { ScanKind, ScanProgressEvent } from './types';

/** Called by scanners as they work: `completed` out of `total` units, plus what they are on now. */
export type ProgressCallback = (completed: number, total: number, currentItem?: string) => void;

const MIN_INTERVAL_MS = 100;

/**
 * Sends `scan-progress` events for one scan to the renderer that asked for it.
 * Intermediate updates are throttled; `started` and `finished` are always sent.
 */
export function trackScanProgress(sender: WebContents, scan: ScanKind): { report: ProgressCallback; finish: () => void } {
  let lastSentAt = 0;
  let last: ScanProgressEvent = { scan, phase: 'started', completed: 0, total: 0 };

  const send = (event: ScanProgressEvent) => {
    last = event;
    if (!sender.isDestroyed()) sender.send('scan-progress', event);
  };

  send(last);

  return {
    report: (completed, total, currentItem) => {
      const now = Date.now();
      if (now - lastSentAt < MIN_INTERVAL_MS) return;
      lastSentAt = now;
      send({ scan, phase: 'progress', completed, total, currentItem });
    },
    finish: () => {
      const total = Math.max(last.total, last.completed, 1);
      send({ scan, phase: 'finished', completed: total, total });
    },
  };
}

/** Runs a scan with progress tracking, making sure `finished` is sent even if the scan throws. */
export async function withScanProgress<T>(
  sender: WebContents,
  scan: ScanKind,
  run: (report: ProgressCallback) => Promise<T>
): Promise<T> {
  const progress = trackScanProgress(sender, scan);
  try {
    return await run(progress.report);
  } finally {
    progress.finish();
  }
}

/** Progress inside a list of steps whose own size is unknown: step `index` of `count`, `fraction` through it. */
export function stepProgress(report: ProgressCallback | undefined, index: number, count: number, fraction: number, label?: string): void {
  if (!report || count <= 0) return;
  const SCALE = 1000;
  const done = Math.round((index + Math.min(1, Math.max(0, fraction))) * SCALE);
  report(done, count * SCALE, label);
}
