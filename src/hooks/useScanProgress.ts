import { useEffect, useState } from 'react';
import { ScanKind, ScanProgressEvent } from '../types';

export interface ScanProgressSummary {
  /** Scans that have started and not finished yet. */
  activeScans: ScanKind[];
  /** Overall progress from 0 to 1, or null while no running scan knows its total yet. */
  fraction: number | null;
  /** What the most recently updated scan is working on. */
  currentItem?: string;
}

function summarize(running: Map<ScanKind, ScanProgressEvent>, latest?: ScanProgressEvent): ScanProgressSummary {
  const events = [...running.values()];
  const known = events.filter((e) => e.total > 0);
  // Scans whose total is still unknown count as 0% so the bar never runs ahead of reality.
  const fraction = known.length === 0 ? null : known.reduce((acc, e) => acc + Math.min(1, e.completed / e.total), 0) / events.length;
  return {
    activeScans: events.map((e) => e.scan),
    fraction,
    currentItem: latest && running.has(latest.scan) ? latest.currentItem : undefined,
  };
}

/**
 * Follows `scan-progress` events from the main process and summarizes all scans running at once.
 */
export function useScanProgress(): ScanProgressSummary {
  const [summary, setSummary] = useState<ScanProgressSummary>({ activeScans: [], fraction: null });

  useEffect(() => {
    if (!window.cputyAPI?.onScanProgress) return;
    const running = new Map<ScanKind, ScanProgressEvent>();
    // The same scan can run twice at once (e.g. a rescan during the startup scan):
    // it stays active until every run of it has finished.
    const runCounts = new Map<ScanKind, number>();
    return window.cputyAPI.onScanProgress((event) => {
      const runs = runCounts.get(event.scan) ?? 0;
      if (event.phase === 'started') {
        runCounts.set(event.scan, runs + 1);
        running.set(event.scan, event);
      } else if (event.phase === 'finished') {
        if (runs <= 1) {
          runCounts.delete(event.scan);
          running.delete(event.scan);
        } else {
          runCounts.set(event.scan, runs - 1);
        }
      } else if (runs > 0) {
        running.set(event.scan, event);
      }
      setSummary(summarize(running, event));
    });
  }, []);

  return summary;
}
