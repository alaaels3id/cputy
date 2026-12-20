// The IPC contract lives in electron/types.ts and is shared with the main process.
export * from '../../electron/types';
import type { CPUTYAPI } from '../../electron/types';

// Renderer-only types below.

export type SpeedTestPhase = 'idle' | 'ping' | 'download' | 'upload' | 'completed' | 'error';

export interface SpeedTestNetworkInfo {
  ip?: string;
  city?: string;
  country?: string;
  asn?: string | number;
  colo?: string;
  isp?: string;
}

export interface SpeedTestResult {
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  packetLossPercent: number;
  peakDownloadMbps: number;
  peakUploadMbps: number;
  networkInfo?: SpeedTestNetworkInfo;
  testedAt: number;
}

export interface SpeedTestHistoryItem extends SpeedTestResult {
  id: string;
}

declare global {
  interface Window {
    cputyAPI: CPUTYAPI;
  }
}
