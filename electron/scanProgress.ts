import type { WebContents } from 'electron';
import type { ScanKind, ScanProgressEvent } from './types';

/**
 * Called by scanners as they work: `completed` out of `total` units, plus what they are on now.
 * It throws ScanCancelledError once the scan is cancelled, so scanners stop at their next report.
 * Scanners should report at the top of their outer loops, outside any try/catch that swallows errors.
 */
export type ProgressCallback = (completed: number, total: number, currentItem?: string) => void;

export class ScanCancelledError extends Error {
  constructor(scan: ScanKind) {
    super(`Scan cancelled: ${scan}`);
    this.name = 'ScanCancelledError';
  }
}

const MIN_INTERVAL_MS = 100;

/**
 * Sends `scan-progress` events for one scan to the renderer that asked for it.
 * Intermediate updates are throttled; `started` and `finished` are always sent.
 */
export function trackScanProgress(
  sender: WebContents,
  scan: ScanKind,
  signal?: AbortSignal
): { report: ProgressCallback; finish: () => void } {
  let lastSentAt = 0;
  let last: ScanProgressEvent = { scan, phase: 'started', completed: 0, total: 0 };

  const send = (event: ScanProgressEvent) => {
    last = event;
    if (!sender.isDestroyed()) sender.send('scan-progress', event);
  };

  send(last);

  return {
    report: (completed, total, currentItem) => {
      if (signal?.aborted) throw new ScanCancelledError(scan);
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

// Scans in flight, per window, so a window can cancel the scans it started.
const activeScans = new Map<number, Set<AbortController>>();

/**
 * Runs a scan with progress tracking and cancellation. `finished` is sent even if the scan
 * throws; a cancelled scan rejects with ScanCancelledError.
 */
export async function withScanProgress<T>(
  sender: WebContents,
  scan: ScanKind,
  run: (report: ProgressCallback, signal: AbortSignal) => Promise<T>
): Promise<T> {
  const controller = new AbortController();
  const senderId = sender.id;
  const scans = activeScans.get(senderId) ?? new Set<AbortController>();
  scans.add(controller);
  activeScans.set(senderId, scans);

  const progress = trackScanProgress(sender, scan, controller.signal);
  try {
    const result = await run(progress.report, controller.signal);
    // A scanner may swallow the cancellation inside its own try/catch and return partial results.
    if (controller.signal.aborted) throw new ScanCancelledError(scan);
    return result;
  } finally {
    progress.finish();
    scans.delete(controller);
    if (scans.size === 0) activeScans.delete(senderId);
  }
}

/** Cancels every scan the given window has in flight. Returns how many were cancelled. */
export function cancelScans(sender: WebContents): number {
  const scans = activeScans.get(sender.id);
  if (!scans) return 0;
  scans.forEach((controller) => controller.abort());
  return scans.size;
}

/** Progress inside a list of steps whose own size is unknown: step `index` of `count`, `fraction` through it. */
export function stepProgress(report: ProgressCallback | undefined, index: number, count: number, fraction: number, label?: string): void {
  if (!report || count <= 0) return;
  const SCALE = 1000;
  const done = Math.round((index + Math.min(1, Math.max(0, fraction))) * SCALE);
  report(done, count * SCALE, label);
}
