import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * Calculates the size of a file or directory recursively. Symlinks are not followed, so the
 * depth limit only guards against pathological trees; real caches nest far deeper than 6 levels.
 */
export async function getPathSize(targetPath: string, maxDepth = 64, currentDepth = 0): Promise<number> {
  if (currentDepth > maxDepth) return 0;
  try {
    const stats = await fs.promises.lstat(targetPath);
    if (stats.isFile()) {
      return stats.size;
    }
    if (stats.isDirectory()) {
      let totalSize = 0;
      const entries = await fs.promises.readdir(targetPath, { withFileTypes: true });
      for (const entry of entries) {
        // Skip symlinks or restricted sockets
        if (entry.isSymbolicLink()) continue;
        const fullPath = path.join(targetPath, entry.name);
        try {
          if (entry.isDirectory()) {
            totalSize += await getPathSize(fullPath, maxDepth, currentDepth + 1);
          } else if (entry.isFile()) {
            const fileStat = await fs.promises.stat(fullPath);
            totalSize += fileStat.size;
          }
        } catch {
          // ignore permission denied on individual sub-files
        }
      }
      return totalSize;
    }
    return 0;
  } catch {
    return 0;
  }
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
