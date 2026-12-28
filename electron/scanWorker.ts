/**
 * Utility process that runs the scanners, so long filesystem walks and file hashing never block
 * the main process (window events, IPC, menus). Started by scanWorkerHost.ts; the protocol types
 * live there too. It holds no Electron APIs beyond process.parentPort.
 */
import type { ScanKind } from './types';
import { ScanCancelledError, type ProgressCallback } from './scanProgress';
import type { ScanWorkerReply, ScanWorkerRequest } from './scanWorkerProtocol';
import { scanSystemJunk } from './scanners/systemJunkScanner';
import { scanDevJunk } from './scanners/devJunkScanner';
import { scanBrowsers } from './scanners/browserScanner';
import { scanPhotosJunk } from './scanners/photosScanner';
import { scanCloudAndLarge } from './scanners/cloudAndLargeScanner';
import { scanDuplicates } from './scanners/duplicateScanner';
import { scanInstalledApps } from './scanners/uninstallerScanner';
import { scanLeftovers } from './scanners/leftoverScanner';
import { buildStorageMap, listStorageFolder } from './storage/storageMap';

// Electron's fs treats every .asar file as a folder. Other Electron apps in /Applications ship
// one, so scans would walk inside the archive instead of counting its size on disk (and slower).
// Set after the imports above: this file and its modules are themselves loaded from app.asar.
process.noAsar = true;

// The arguments were validated in the main process before they were sent here.
const runners: Record<ScanKind, (report: ProgressCallback, args: unknown[]) => Promise<unknown>> = {
  system: (report) => scanSystemJunk(report),
  developer: (report) => scanDevJunk(report),
  browsers: (report) => scanBrowsers(report),
  photos: (report) => scanPhotosJunk(report),
  apps: (report) => scanInstalledApps(report),
  leftovers: (report) => scanLeftovers(report),
  cloud_large: (report, [minSize]) => scanCloudAndLarge(minSize as number | undefined, report),
  duplicates: (report, [dir]) => scanDuplicates(dir as string | undefined, report),
  storage: (report) => buildStorageMap(report),
  storage_folder: (report, [folder]) => listStorageFolder(folder as string, report),
};

// Scanners report per file; the main process only shows ~10 updates a second.
const PROGRESS_INTERVAL_MS = 50;

const running = new Map<number, AbortController>();
const port = process.parentPort;

function reply(message: ScanWorkerReply): void {
  port.postMessage(message);
}

async function runScan(id: number, kind: ScanKind, args: unknown[]): Promise<void> {
  const controller = new AbortController();
  running.set(id, controller);
  let lastSentAt = 0;

  const report: ProgressCallback = (completed, total, currentItem) => {
    if (controller.signal.aborted) throw new ScanCancelledError(kind);
    const now = Date.now();
    if (now - lastSentAt < PROGRESS_INTERVAL_MS) return;
    lastSentAt = now;
    reply({ type: 'progress', id, completed, total, currentItem });
  };

  try {
    const result = await runners[kind](report, args);
    // A scanner may swallow the cancellation inside its own try/catch and return partial results.
    if (controller.signal.aborted) throw new ScanCancelledError(kind);
    reply({ type: 'result', id, result });
  } catch (err) {
    const cancelled = err instanceof ScanCancelledError || controller.signal.aborted;
    reply({ type: 'error', id, cancelled, message: err instanceof Error ? err.message : String(err) });
  } finally {
    running.delete(id);
  }
}

port.on('message', ({ data }: { data: ScanWorkerRequest }) => {
  if (data.type === 'scan') {
    void runScan(data.id, data.kind, data.args);
  } else if (data.type === 'cancel') {
    running.get(data.id)?.abort();
  }
});
