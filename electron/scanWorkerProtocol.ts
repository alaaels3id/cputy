/** Messages between the main process (scanWorkerHost.ts) and the scanner process (scanWorker.ts). */
import type { ScanKind } from './types';

export type ScanWorkerRequest =
  | { type: 'scan'; id: number; kind: ScanKind; args: unknown[] }
  | { type: 'cancel'; id: number };

export type ScanWorkerReply =
  | { type: 'progress'; id: number; completed: number; total: number; currentItem?: string }
  | { type: 'result'; id: number; result: unknown }
  | { type: 'error'; id: number; cancelled: boolean; message: string };
