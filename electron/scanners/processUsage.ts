/** What the running apps use now, with an app's helper processes counted as one. */
import { execFile } from 'child_process';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';
import type { AppUsage } from '../types';

const execFileAsync = promisify(execFile);
const OPTIONS = { maxBuffer: 20 * 1024 * 1024, timeout: 15_000, windowsHide: true, env: { ...process.env, LC_ALL: 'C' } };
/** Enough for the screen to show the largest by either measure. */
const LISTED = 8;

interface ProcessReading {
  name: string;
  /** Share of one core. */
  cpuPercent: number;
  memoryBytes: number;
}

const UNITS: Record<string, number> = { B: 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3, T: 1024 ** 4 };

/** The app a process belongs to: the outermost .app in its path, or its own file name. */
export function appOfProcess(command: string): string {
  return command.match(/\/([^/]+)\.app\//)?.[1] ?? path.posix.basename(command);
}

/** Reads `top -l 2 -stats pid,cpu,mem`. Only the last sample counts: the first has no processor use. */
export function parseTop(top: string, ps: string): ProcessReading[] {
  const commands = new Map([...ps.matchAll(/^\s*(\d+)\s+(.+?)\s*$/gm)].map((match) => [match[1], match[2]]));
  const last = top.slice(top.lastIndexOf('\nPID'));
  return [...last.matchAll(/^(\d+)\*?\s+([\d.]+)\s+(\d+)([BKMGT])/gm)].flatMap(([, pid, cpu, amount, unit]) => {
    const command = commands.get(pid);
    // `top` is this reading itself.
    if (!command || command.endsWith('/top')) return [];
    return [{ name: appOfProcess(command), cpuPercent: Number(cpu), memoryBytes: Number(amount) * UNITS[unit] }];
  });
}

/** Reads Win32_PerfFormattedData_PerfProc_Process as JSON. "chrome#3" is another process of "chrome". */
export function parseWindowsProcesses(json: string): ProcessReading[] {
  const parsed = JSON.parse(json) as Array<{ Name: string; PercentProcessorTime: number; WorkingSetPrivate: number }>;
  return (Array.isArray(parsed) ? parsed : [parsed])
    .filter(({ Name }) => Name !== '_Total' && Name !== 'Idle')
    .map(({ Name, PercentProcessorTime, WorkingSetPrivate }) => ({
      name: Name.replace(/#\d+$/, ''),
      cpuPercent: Number(PercentProcessorTime),
      memoryBytes: Number(WorkingSetPrivate),
    }));
}

/** Adds up each app's processes, and keeps the largest by processor and by memory. */
export function largestApps(readings: ProcessReading[], cores: number): AppUsage[] {
  const apps = new Map<string, AppUsage>();
  for (const { name, cpuPercent, memoryBytes } of readings) {
    const app = apps.get(name) ?? { name, cpuPercent: 0, memoryBytes: 0 };
    app.cpuPercent += cpuPercent / cores;
    app.memoryBytes += memoryBytes;
    apps.set(name, app);
  }
  const largestBy = (key: 'cpuPercent' | 'memoryBytes') => [...apps.values()].sort((a, b) => b[key] - a[key]).slice(0, LISTED);
  return [...new Set([...largestBy('cpuPercent'), ...largestBy('memoryBytes')])];
}

async function readProcesses(): Promise<ProcessReading[]> {
  if (process.platform === 'win32') {
    const command =
      'Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Select-Object Name,PercentProcessorTime,WorkingSetPrivate | ConvertTo-Json -Compress';
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], OPTIONS);
    return parseWindowsProcesses(stdout);
  }
  const [top, ps] = await Promise.all([
    execFileAsync('/usr/bin/top', ['-l', '2', '-s', '1', '-stats', 'pid,cpu,mem'], OPTIONS),
    execFileAsync('/bin/ps', ['-Axo', 'pid=,comm='], OPTIONS),
  ]);
  return parseTop(top.stdout, ps.stdout);
}

let running: Promise<AppUsage[]> | null = null;

/** Takes about two seconds. Calls made meanwhile share the same reading. */
export function getAppUsage(): Promise<AppUsage[]> {
  running ??= readProcesses()
    .then((readings) => largestApps(readings, os.cpus().length))
    .finally(() => {
      running = null;
    });
  return running;
}
