/**
 * Builds the storage map: where the used space on the startup disk goes. Runs in the scanner
 * process (no Electron APIs).
 *
 * Each category is a list of folders. A folder is walked once, skipping any folder that belongs to
 * another category (so ~/Library/Caches is not also counted in the home folder), without leaving
 * its volume, and with hard links counted once across the whole map. On macOS, the operating
 * system's own APFS volumes are read from `diskutil` instead of being walked. Whatever used space
 * is left over is reported as `unmeasured`, so the categories always add up to the used space.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { isStrictlyInside, measurePath, type MeasureResult } from '../scanners/fsUtils';
import { getDiskStats } from '../osChecker';
import { getFullDiskAccessStatus } from '../permissions';
import type { ProgressCallback } from '../scanProgress';
import type { StorageCategory, StorageCategoryId, StorageEntry, StorageFolder, StorageMap } from '../types';

const execFileAsync = promisify(execFile);

/** Items listed per category, and per folder when drilling down. */
export const TOP_ITEMS = 20;
/** Categories whose folders say nothing by themselves, such as the home folder: list what is in them. */
const LISTED_BY_CONTENT: ReadonlySet<StorageCategoryId> = new Set(['personal', 'app_data']);
const FOLDER_CHILDREN = 200;

export interface CategoryDefinition {
  id: StorageCategoryId;
  /** Folders to walk. Missing ones are skipped. */
  paths: string[];
}

export function macCategoryDefinitions(home: string): CategoryDefinition[] {
  const h = (rel: string) => path.join(home, rel);
  return [
    { id: 'applications', paths: ['/Applications', h('Applications')] },
    {
      id: 'developer',
      paths: [
        '/Library/Developer',
        h('Library/Developer'),
        '/opt/homebrew',
        '/usr/local',
        h('.npm'),
        h('.nvm'),
        h('.yarn'),
        h('.pnpm-store'),
        h('.bun'),
        h('.gradle'),
        h('.m2'),
        h('.cargo'),
        h('.rustup'),
        h('.android'),
        h('.pub-cache'),
        h('.cocoapods'),
        h('.docker'),
        h('Library/Containers/com.docker.docker'),
      ],
    },
    {
      id: 'caches',
      paths: [h('Library/Caches'), '/Library/Caches', '/private/var/folders', h('.cache'), h('Library/Logs'), '/Library/Logs', '/private/var/log'],
    },
    { id: 'mail_messages', paths: [h('Library/Mail'), h('Library/Messages')] },
    { id: 'device_backups', paths: [h('Library/Application Support/MobileSync/Backup')] },
    { id: 'icloud', paths: [h('Library/Mobile Documents')] },
    {
      id: 'app_data',
      paths: [h('Library/Application Support'), h('Library/Containers'), h('Library/Group Containers'), '/Library/Application Support'],
    },
    { id: 'photos', paths: [h('Pictures')] },
    { id: 'trash', paths: [h('.Trash')] },
    { id: 'virtual_memory', paths: ['/private/var/vm'] },
    {
      id: 'system_data',
      paths: ['/System/Volumes/Data/System', '/System/Volumes/Data/MobileSoftwareUpdate', '/private/var', '/Library'],
    },
    { id: 'personal', paths: [home, '/Users/Shared'] },
  ];
}

export function windowsCategoryDefinitions(home: string, env: NodeJS.ProcessEnv = process.env): CategoryDefinition[] {
  const drive = `${env.SystemDrive || 'C:'}\\`;
  const windowsDir = env.SystemRoot || path.join(drive, 'Windows');
  const programFiles = env.ProgramFiles || path.join(drive, 'Program Files');
  const programFilesX86 = env['ProgramFiles(x86)'] || path.join(drive, 'Program Files (x86)');
  const programData = env.ProgramData || path.join(drive, 'ProgramData');
  const local = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const roaming = env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const h = (...parts: string[]) => path.join(home, ...parts);
  return [
    { id: 'applications', paths: [programFiles, programFilesX86, path.join(local, 'Programs')] },
    {
      id: 'developer',
      paths: [path.join(local, 'npm-cache'), h('.nvm'), path.join(roaming, 'nvm'), h('.gradle'), h('.m2'), h('.cargo'), h('.rustup'), h('.android'), path.join(local, 'Docker')],
    },
    {
      id: 'caches',
      paths: [path.join(local, 'Temp'), path.join(windowsDir, 'Temp'), path.join(local, 'Microsoft', 'Windows', 'INetCache'), path.join(local, 'CrashDumps')],
    },
    { id: 'device_backups', paths: [h('Apple', 'MobileSync', 'Backup'), path.join(roaming, 'Apple Computer', 'MobileSync', 'Backup')] },
    { id: 'icloud', paths: [h('iCloudDrive')] },
    { id: 'app_data', paths: [roaming, local, programData] },
    { id: 'photos', paths: [h('Pictures')] },
    { id: 'trash', paths: [path.join(drive, '$Recycle.Bin')] },
    { id: 'system_data', paths: [windowsDir] },
    { id: 'personal', paths: [home, path.join(drive, 'Users', 'Public')] },
  ];
}

/**
 * For each folder to walk, the other categories' folders nested inside it: those are measured on
 * their own and must be skipped. A folder listed twice (in two categories) is only walked for the
 * first one.
 */
export function planWalks(definitions: CategoryDefinition[]): Array<{ id: StorageCategoryId; path: string; exclude: Set<string> }> {
  const all = definitions.flatMap((def) => def.paths.map((p) => ({ id: def.id, path: path.resolve(p) })));
  const seen = new Set<string>();
  const walks: Array<{ id: StorageCategoryId; path: string; exclude: Set<string> }> = [];
  for (const entry of all) {
    if (seen.has(entry.path)) continue;
    seen.add(entry.path);
    const exclude = new Set(all.filter((other) => isStrictlyInside(other.path, entry.path)).map((other) => other.path));
    walks.push({ ...entry, exclude });
  }
  return walks;
}

/** Plist XML to a JS value, with the system's plutil (no plist dependency). */
function parsePlist(xml: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const child = spawn('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '-']);
    let out = '';
    child.stdout.on('data', (chunk) => (out += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`plutil exited with ${code}`));
      try {
        resolve(JSON.parse(out));
      } catch (err) {
        reject(err);
      }
    });
    child.stdin.end(xml);
  });
}

interface ApfsVolume {
  roles: string[];
  usedBytes: number;
}

/** The APFS volumes in the startup disk's container, with what each one uses. */
async function getApfsVolumes(): Promise<ApfsVolume[]> {
  const info = (await parsePlist((await execFileAsync('diskutil', ['info', '-plist', '/'])).stdout)) as {
    APFSContainerReference?: string;
  };
  if (!info.APFSContainerReference) return [];
  const list = (await parsePlist((await execFileAsync('diskutil', ['apfs', 'list', '-plist', info.APFSContainerReference])).stdout)) as {
    Containers?: Array<{ Volumes?: Array<{ Roles?: string[]; CapacityInUse?: number }> }>;
  };
  return (list.Containers?.[0]?.Volumes ?? []).map((v) => ({ roles: v.Roles ?? [], usedBytes: v.CapacityInUse ?? 0 }));
}

/** macOS's own volumes and the VM volume, which are measured without walking any file. */
export function volumeCategorySizes(volumes: ApfsVolume[]): Partial<Record<StorageCategoryId, number>> {
  const sum = (roles: string[]) =>
    volumes.filter((v) => v.roles.some((role) => roles.includes(role))).reduce((total, v) => total + v.usedBytes, 0);
  return { macos: sum(['System', 'Preboot', 'Recovery', 'Update', 'xART', 'Hardware']), virtual_memory: sum(['VM']) };
}

interface MeasuredCategory {
  id: StorageCategoryId;
  walkedBytes: number;
  volumeBytes: number;
  unreadableDirectories: number;
  walked: Array<{ path: string; result: MeasureResult }>;
}

function topItemsFor(category: MeasuredCategory): StorageEntry[] {
  // One folder: show what is inside it. Several: show the folders themselves.
  const items =
    category.walked.length === 1 || LISTED_BY_CONTENT.has(category.id)
      ? category.walked.flatMap(({ result }) => result.children)
      : category.walked.map(({ path: p, result }) => ({ name: p, path: p, size: result.size, isDirectory: true }));
  return items.filter((item) => item.size > 0).sort((a, b) => b.size - a.size).slice(0, TOP_ITEMS);
}

/**
 * Turns the measurements into the map. Sizes are clamped so the categories never add up to more
 * than the used space (APFS clones can make walked sizes exceed it), and `unmeasured` takes the rest.
 */
export function assembleStorageMap(
  disk: { totalBytes: number; freeBytes: number },
  measured: MeasuredCategory[]
): Pick<StorageMap, 'totalBytes' | 'usedBytes' | 'freeBytes' | 'categories'> {
  const usedBytes = Math.max(0, disk.totalBytes - disk.freeBytes);
  const categories: StorageCategory[] = measured
    .map((m) => ({
      id: m.id,
      size: m.walkedBytes + m.volumeBytes,
      measurement: m.walked.length === 0 ? ('volume' as const) : m.unreadableDirectories > 0 ? ('partial' as const) : ('walked' as const),
      paths: m.walked.map((w) => w.path),
      topItems: topItemsFor(m),
    }))
    .filter((c) => c.size > 0)
    .sort((a, b) => b.size - a.size);

  const accounted = categories.reduce((total, c) => total + c.size, 0);
  categories.push({ id: 'unmeasured', size: Math.max(0, usedBytes - accounted), measurement: 'remainder', paths: [], topItems: [] });
  return { totalBytes: disk.totalBytes, usedBytes, freeBytes: disk.freeBytes, categories };
}

export async function buildStorageMap(report?: ProgressCallback): Promise<StorageMap> {
  const startedAt = Date.now();
  const home = os.homedir();
  const isMac = process.platform === 'darwin';
  const definitions = isMac ? macCategoryDefinitions(home) : windowsCategoryDefinitions(home);
  const walks = planWalks(definitions);

  const [disk, volumes, fullDiskAccess] = await Promise.all([
    getDiskStats(isMac ? '/' : undefined),
    isMac ? getApfsVolumes().catch(() => []) : Promise.resolve([]),
    getFullDiskAccessStatus(),
  ]);
  const volumeSizes = volumeCategorySizes(volumes);

  const byId = new Map<StorageCategoryId, MeasuredCategory>();
  const categoryFor = (id: StorageCategoryId) => {
    let entry = byId.get(id);
    if (!entry) {
      entry = { id, walkedBytes: 0, volumeBytes: volumeSizes[id] ?? 0, unreadableDirectories: 0, walked: [] };
      byId.set(id, entry);
    }
    return entry;
  };
  for (const id of Object.keys(volumeSizes) as StorageCategoryId[]) categoryFor(id);

  // Progress is bytes measured out of the used space, which is known up front. The walk cannot
  // see everything (permissions), so it stops short of 100% until the map is done.
  const usedBytes = Math.max(1, disk.totalBytes - disk.freeBytes);
  let measuredBytes = Object.values(volumeSizes).reduce((total, size) => total + (size ?? 0), 0);
  const reportProgress = (currentItem: string) => report?.(Math.min(measuredBytes, usedBytes * 0.99), usedBytes, currentItem);

  const seenHardLinks = new Set<string>();
  for (const walk of walks) {
    reportProgress(walk.path);
    try {
      await fs.promises.lstat(walk.path);
    } catch {
      continue; // not on this computer
    }
    const result = await measurePath(walk.path, {
      exclude: walk.exclude,
      sameDevice: true,
      withChildren: true,
      seenHardLinks,
      // Throws once the scan is cancelled, which stops the walk.
      onDirectory: reportProgress,
      onBytes: (bytes) => (measuredBytes += bytes),
    });
    const category = categoryFor(walk.id);
    category.walkedBytes += result.size;
    category.unreadableDirectories += result.unreadableDirectories;
    category.walked.push({ path: walk.path, result });
  }

  return {
    ...assembleStorageMap(disk, [...byId.values()]),
    fullDiskAccess,
    scannedAt: Date.now(),
    durationMs: Date.now() - startedAt,
  };
}

/** One folder's direct children and their sizes, for drilling down in the map. */
export async function listStorageFolder(folderPath: string, report?: ProgressCallback): Promise<StorageFolder> {
  const result = await measurePath(folderPath, {
    sameDevice: true,
    withChildren: true,
    onDirectory: (dir) => report?.(0, 0, dir),
  });
  return {
    path: folderPath,
    size: result.size,
    children: result.children.filter((child) => child.size > 0).slice(0, FOLDER_CHILDREN),
    unreadableDirectories: result.unreadableDirectories,
  };
}
