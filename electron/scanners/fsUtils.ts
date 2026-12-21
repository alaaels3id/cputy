import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * Bytes a file occupies on disk, which is what deleting it frees. `st_blocks` counts 512-byte
 * units on macOS and Linux, so sparse files (VM images, databases) count only their written data
 * and small files count the whole block they use. Windows reports no block count, so it falls back
 * to the file length there.
 */
export function allocatedSize(stats: fs.Stats): number {
  if (process.platform === 'win32' || typeof stats.blocks !== 'number' || Number.isNaN(stats.blocks)) {
    return stats.size;
  }
  return stats.blocks * 512;
}

/**
 * Caps concurrent filesystem calls across every running walk: enough parallelism to be fast on
 * SSDs, and far below the per-process open-file limit (EMFILE).
 */
const MAX_CONCURRENT_FS_CALLS = 64;
let activeFsCalls = 0;
// A FIFO queue with a moving head: Array.shift() is O(n), and a walk over millions of files can
// queue millions of calls.
let waitingFsCalls: Array<() => void> = [];
let waitingHead = 0;

function nextWaiter(): (() => void) | undefined {
  if (waitingHead >= waitingFsCalls.length) return undefined;
  const next = waitingFsCalls[waitingHead++];
  // Drop the consumed part now and then so the array does not grow without bound.
  if (waitingHead > 4096 && waitingHead * 2 > waitingFsCalls.length) {
    waitingFsCalls = waitingFsCalls.slice(waitingHead);
    waitingHead = 0;
  }
  return next;
}

async function limitFs<T>(call: () => Promise<T>): Promise<T> {
  if (activeFsCalls >= MAX_CONCURRENT_FS_CALLS) {
    await new Promise<void>((resolve) => waitingFsCalls.push(resolve));
  } else {
    activeFsCalls++;
  }
  try {
    return await call();
  } finally {
    const next = nextWaiter();
    // Hand the slot straight to the next waiter; only free it when nobody is waiting.
    if (next) next();
    else activeFsCalls--;
  }
}

export interface MeasureOptions {
  /** Deepest level to descend to; the starting path is level 0. */
  maxDepth?: number;
  /** Absolute paths to skip, with everything under them (measured on their own elsewhere). */
  exclude?: ReadonlySet<string>;
  /** Do not cross into other volumes (mounted disks, the APFS VM volume, network shares). */
  sameDevice?: boolean;
  /** Also return the size of each direct child of the starting folder. */
  withChildren?: boolean;
  /** Hard links already counted elsewhere; share one set across measurements to count each file once. */
  seenHardLinks?: Set<string>;
  /** Called for every folder entered. It may throw (e.g. a cancelled scan) to stop the walk. */
  onDirectory?: (dirPath: string) => void;
  /** Called with each counted file's on-disk size, for byte-based progress. */
  onBytes?: (bytes: number) => void;
}

export interface MeasuredChild {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
}

export interface MeasureResult {
  size: number;
  /** Direct children, largest first (only with `withChildren`). */
  children: MeasuredChild[];
  /** Folders that could not be read, usually for lack of permission; their content is not counted. */
  unreadableDirectories: number;
}

/**
 * Walks a file or folder and adds up what it occupies on disk (see allocatedSize). Symlinks are
 * not followed, and a file with several hard links counts once. Unreadable entries count as 0.
 *
 * APFS clones (copies that share blocks) still count in full: the filesystem does not expose
 * which blocks are shared.
 */
export async function measurePath(targetPath: string, options: MeasureOptions = {}): Promise<MeasureResult> {
  const { maxDepth = 64, exclude, sameDevice = false, withChildren = false, onDirectory, onBytes } = options;
  const seenHardLinks = options.seenHardLinks ?? new Set<string>();
  let rootDevice: number | undefined;
  let unreadableDirectories = 0;

  const sizeOf = async (entryPath: string, depth: number): Promise<{ size: number; isDirectory: boolean }> => {
    if (depth > maxDepth || exclude?.has(entryPath)) return { size: 0, isDirectory: false };
    let stats: fs.Stats;
    try {
      stats = await limitFs(() => fs.promises.lstat(entryPath));
    } catch {
      return { size: 0, isDirectory: false };
    }
    if (rootDevice === undefined) rootDevice = stats.dev;
    else if (sameDevice && stats.dev !== rootDevice) return { size: 0, isDirectory: stats.isDirectory() };

    if (stats.isFile()) {
      if (stats.nlink > 1) {
        const key = `${stats.dev}:${stats.ino}`;
        if (seenHardLinks.has(key)) return { size: 0, isDirectory: false };
        seenHardLinks.add(key);
      }
      const size = allocatedSize(stats);
      onBytes?.(size);
      return { size, isDirectory: false };
    }
    if (!stats.isDirectory()) return { size: 0, isDirectory: false }; // symlinks, sockets, devices

    onDirectory?.(entryPath);
    let names: string[];
    try {
      names = await limitFs(() => fs.promises.readdir(entryPath));
    } catch {
      unreadableDirectories++;
      return { size: 0, isDirectory: true };
    }
    const sizes = await Promise.all(names.map((name) => sizeOf(path.join(entryPath, name), depth + 1)));

    if (withChildren && depth === 0) {
      rootChildren = names
        .map((name, i) => ({ name, path: path.join(entryPath, name), size: sizes[i].size, isDirectory: sizes[i].isDirectory }))
        .sort((a, b) => b.size - a.size);
    }
    return { size: sizes.reduce((total, entry) => total + entry.size, 0), isDirectory: true };
  };

  let rootChildren: MeasuredChild[] = [];
  const { size } = await sizeOf(targetPath, 0);
  return { size, children: rootChildren, unreadableDirectories };
}

/** On-disk size of a file or folder, recursively (see measurePath). */
export async function getPathSize(targetPath: string, maxDepth = 64): Promise<number> {
  return (await measurePath(targetPath, { maxDepth })).size;
}

/**
 * Checks if a path exists
 */
export async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Expands tilde ~ to user home directory
 */
export function expandHome(filePath: string): string {
  if (filePath.startsWith('~')) {
    return path.join(os.homedir(), filePath.slice(1));
  }
  return filePath;
}

/**
 * Human-readable size formatting (e.g. 2.4 GB)
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Joins `name` onto `parent` only if `name` is one plain path segment, so the result is a direct
 * child of `parent`. Returns null otherwise. Use it for names that come from outside the app,
 * such as an app's bundle identifier, which could otherwise be '../../Documents'.
 */
export function childPath(parent: string, name: string): string | null {
  if (!name || name === '.' || name === '..' || /[/\\\0]/.test(name)) return null;
  const joined = path.resolve(parent, name);
  return path.dirname(joined) === path.resolve(parent) ? joined : null;
}

/**
 * Safety check: Ensures paths are safe to touch and not critical macOS / Windows system root paths
 */
/**
 * True when `child` is strictly inside `parent` (not equal to it), using path separators
 * so that "/Users/a" does not match "/Users/ab". Case-insensitive on Windows.
 */
export function isStrictlyInside(child: string, parent: string): boolean {
  const isWin = process.platform === 'win32';
  const norm = (p: string) => (isWin ? path.resolve(p).toLowerCase() : path.resolve(p));
  const c = norm(child);
  const base = norm(parent);
  const prefix = base.endsWith(path.sep) ? base : base + path.sep;
  return c.startsWith(prefix) && c.length > prefix.length;
}

/**
 * Safety check: Ensures paths are safe to touch and not critical macOS / Windows system root paths
 */
export function isPathSafe(targetPath: string): boolean {
  const isWin = process.platform === 'win32';
  const norm = (p: string) => (isWin ? path.resolve(p).toLowerCase() : path.resolve(p));
  const normalized = norm(targetPath);
  const home = os.homedir();

  const dangerousRoots = [
    '/',
    '/System',
    '/System/Library',
    '/usr',
    '/usr/bin',
    '/usr/sbin',
    '/bin',
    '/sbin',
    '/private',
    '/private/etc',
    '/private/var',
    '/etc',
    '/var',
    '/dev',
    '/Library',
    '/Applications',
    '/Users',
    home,
    path.join(home, 'Applications'),
    path.join(home, 'Desktop'),
    path.join(home, 'Documents'),
    path.join(home, 'Downloads'),
    path.join(home, 'Library'),
    path.join(home, 'Library/Application Support'),
    path.join(home, 'Library/Caches'),
    path.join(home, 'Library/Containers'),
    path.join(home, 'Library/Preferences'),
    path.join(home, 'Pictures'),
    path.join(home, 'Movies'),
    path.join(home, 'Music'),
    path.join(home, 'Videos'),
  ];

  if (isWin) {
    const sysDrive = process.env.SystemDrive || 'C:';
    dangerousRoots.push(
      `${sysDrive}\\`,
      path.join(sysDrive, '\\Windows'),
      path.join(sysDrive, '\\Windows\\System32'),
      path.join(sysDrive, '\\Program Files'),
      path.join(sysDrive, '\\Program Files (x86)'),
      path.join(sysDrive, '\\ProgramData'),
      path.join(sysDrive, '\\Users'),
      path.join(home, 'AppData'),
      path.join(home, 'AppData', 'Roaming'),
      path.join(home, 'AppData', 'Local'),
      path.join(home, 'AppData', 'LocalLow')
    );
  }

  if (dangerousRoots.some((root) => norm(root) === normalized)) {
    return false;
  }

  // Never touch anything inside core OS directories, whatever the caller says.
  const forbiddenTrees = isWin
    ? [path.join(process.env.SystemRoot || 'C:\\Windows')]
    : ['/System', '/usr', '/bin', '/sbin', '/etc', '/dev', '/private/etc'];
  if (forbiddenTrees.some((tree) => isStrictlyInside(normalized, tree))) {
    return false;
  }

  const allowedRoots = [
    '/Library/Caches',
    '/Library/Logs',
    '/private/var/log',
    '/tmp',
    '/private/tmp',
    '/var/tmp',
    '/Applications',
  ];

  if (isWin) {
    allowedRoots.push(
      process.env.ProgramFiles || 'C:\\Program Files',
      process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
      process.env.ProgramData || 'C:\\ProgramData'
    );
    if (process.env.TEMP) allowedRoots.push(process.env.TEMP);
    if (process.env.TMP) allowedRoots.push(process.env.TMP);
  }

  if (allowedRoots.some((root) => root && isStrictlyInside(normalized, root))) {
    return true;
  }

  // Anything else inside the user's home (but not a protected root above) may be cleaned.
  return isStrictlyInside(normalized, home);
}
