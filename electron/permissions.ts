import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { FullDiskAccessStatus } from './types';

/**
 * Folders macOS only lets an app read once it has Full Disk Access. Without it, scans silently
 * skip them (and anything else under that protection), so the reported sizes come out too low.
 */
function protectedProbePaths(home = os.homedir()): string[] {
  return [
    path.join(home, 'Library/Safari'),
    path.join(home, 'Library/Mail'),
    path.join(home, 'Library/Messages'),
    path.join(home, 'Library/Application Support/com.apple.TCC/TCC.db'),
  ];
}

type ProbeResult = 'readable' | 'denied' | 'missing';

async function probe(target: string): Promise<ProbeResult> {
  try {
    const stats = await fs.promises.stat(target);
    if (stats.isDirectory()) await fs.promises.readdir(target);
    else await (await fs.promises.open(target, 'r')).close();
    return 'readable';
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return code === 'EPERM' || code === 'EACCES' ? 'denied' : 'missing';
  }
}

/** One readable protected path proves access; a refused one proves its absence. */
export function classifyProbes(results: ProbeResult[]): FullDiskAccessStatus {
  if (results.includes('readable')) return 'granted';
  if (results.includes('denied')) return 'denied';
  return 'unknown';
}

export async function getFullDiskAccessStatus(): Promise<FullDiskAccessStatus> {
  if (process.platform !== 'darwin') return 'not-applicable';
  return classifyProbes(await Promise.all(protectedProbePaths().map(probe)));
}

/** System Settings → Privacy & Security → Full Disk Access. */
export const FULL_DISK_ACCESS_SETTINGS_URL = 'x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles';
