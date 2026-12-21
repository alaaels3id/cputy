/**
 * Moving items from the storage map to the Trash.
 *
 * The map shows the whole disk, so it is held to stricter rules than the cleaners: an item can go
 * to the Trash only if
 *   - the map itself showed it (a category's top item or a child in the folder browser), never a
 *     path the renderer made up;
 *   - it is inside the home folder or /Applications (on Windows, the home folder),
 *     and not one of the folders isPathSafe protects (the home folder itself, ~/Library, …).
 * Items are only moved to the Trash, never deleted, so the user can put them back.
 */
import * as os from 'node:os';
import * as path from 'node:path';
import { isPathSafe, isStrictlyInside } from '../scanners/fsUtils';
import type { StorageEntry, StorageFolder, StorageMap } from '../types';

export function trashableRoots(platform: NodeJS.Platform = process.platform, home = os.homedir()): string[] {
  return platform === 'darwin' ? [home, '/Applications'] : [home];
}

export function isTrashableStoragePath(targetPath: string, roots = trashableRoots()): boolean {
  if (!path.isAbsolute(targetPath)) return false;
  return roots.some((root) => isStrictlyInside(targetPath, root)) && isPathSafe(targetPath);
}

const normalize = (p: string) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));

/** Sizes of the items the map has shown and that may go to the Trash, by path. */
const shownItems = new Map<string, number>();

function register(entries: StorageEntry[]): void {
  for (const entry of entries) {
    entry.trashable = isTrashableStoragePath(entry.path);
    if (entry.trashable) shownItems.set(normalize(entry.path), entry.size);
  }
}

/** Marks which of the map's items may go to the Trash, and remembers them. Returns the map. */
export function registerStorageMap(map: StorageMap): StorageMap {
  for (const category of map.categories) register(category.topItems);
  return map;
}

export function registerStorageFolder(folder: StorageFolder): StorageFolder {
  register(folder.children);
  return folder;
}

export function wasShownByStorageMap(targetPath: string): boolean {
  return shownItems.has(normalize(targetPath));
}

export function shownSize(targetPath: string): number {
  return shownItems.get(normalize(targetPath)) ?? 0;
}

export function forgetStorageItem(targetPath: string): void {
  shownItems.delete(normalize(targetPath));
}
