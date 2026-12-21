/**
 * Runs scans in the scanner utility process (scanWorker.ts). The process starts on the first scan
 * and stays up; if it exits, the scans in flight fail and the next scan starts a new one.
 */
import { utilityProcess, type UtilityProcess } from 'electron';
import * as path from 'path';
import type { ScanKind } from './types';
import { ScanCancelledError, type ProgressCallback } from './scanProgress';
import type { ScanWorkerReply, ScanWorkerRequest } from './scanWorkerProtocol';
import { writeLogLine } from './logger';

interface PendingScan {
  kind: ScanKind;
  report: ProgressCallback;
  resolve: (result: unknown) => void;
  reject: (err: Error) => void;
}

let worker: UtilityProcess | null = null;
let nextId = 1;
const pending = new Map<number, PendingScan>();

function send(message: ScanWorkerRequest): void {
  worker?.postMessage(message);
}

function onReply(message: ScanWorkerReply): void {
  const scan = pending.get(message.id);
  if (!scan) return;

  if (message.type === 'progress') {
    try {
      scan.report(message.completed, message.total, message.currentItem);
    } catch {
      // report throws once the scan is cancelled; the cancel request is already on its way.
    }
    return;
  }

  pending.delete(message.id);
  if (message.type === 'result') {
    scan.resolve(message.result);
  } else if (message.cancelled) {
    scan.reject(new ScanCancelledError(scan.kind));
  } else {
    scan.reject(new Error(message.message));
  }
}

function getWorker(): UtilityProcess {
  if (worker) return worker;
  const started = utilityProcess.fork(path.join(__dirname, 'scanWorker.js'), [], {
    serviceName: 'CPUTY Scanner',
    stdio: 'pipe',
  });
  started.on('message', onReply);
  // The scanner's console output goes to the terminal and the log file, like the main process's.
  for (const [stream, level] of [[started.stdout, 'scanner'], [started.stderr, 'scanner:error']] as const) {
    stream?.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      (level === 'scanner' ? process.stdout : process.stderr).write(text);
      for (const line of text.split('\n')) if (line.trim()) writeLogLine(level, line);
    });
  }
  started.on('exit', (code) => {
    if (worker === started) worker = null;
    const error = new Error(`The scanner process exited unexpectedly (code ${code}).`);
    pending.forEach((scan) => scan.reject(error));
    pending.clear();
  });
  worker = started;
  return started;
}

/** Runs one scan in the scanner process. Rejects with ScanCancelledError once `signal` aborts. */
export function runScanInWorker<T>(kind: ScanKind, args: unknown[], report: ProgressCallback, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new ScanCancelledError(kind));

  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { kind, report, resolve: resolve as (result: unknown) => void, reject });
    getWorker();
    send({ type: 'scan', id, kind, args });
    signal.addEventListener('abort', () => send({ type: 'cancel', id }), { once: true });
  });
}

/** Stops the scanner process, e.g. when the app quits. */
export function stopScanWorker(): void {
  worker?.kill();
  worker = null;
}
