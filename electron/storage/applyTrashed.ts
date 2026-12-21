/**
 * Updates a storage map after items were moved to the Trash, without analyzing the disk again.
 * The space is not freed yet (the Trash is on the same disk), so each item's size moves from its
 * category to the Trash category; used and free space stay as they are.
 *
 * Pure (no Node or Electron imports), so the renderer uses it too.
 */
import type { StorageCategory, StorageMap } from '../types';

export interface TrashedItem {
  path: string;
  size: number;
}

function isInside(child: string, parent: string): boolean {
  if (child === parent) return true;
  const sep = parent.includes('\\') ? '\\' : '/';
  return child.startsWith(parent.endsWith(sep) ? parent : parent + sep);
}

/** The category an item belongs to: the one listing it, else the one whose folder holds it most closely. */
function categoryOf(categories: StorageCategory[], itemPath: string): StorageCategory | undefined {
  const listing = categories.find((category) => category.topItems.some((item) => item.path === itemPath));
  if (listing) return listing;
  let best: StorageCategory | undefined;
  let bestLength = -1;
  for (const category of categories) {
    if (category.id === 'unmeasured' || category.id === 'trash') continue;
    for (const folder of category.paths) {
      if (folder.length > bestLength && isInside(itemPath, folder)) {
        best = category;
        bestLength = folder.length;
      }
    }
  }
  return best;
}

export function applyTrashed(map: StorageMap, trashed: TrashedItem[]): StorageMap {
  const categories = map.categories.map((category) => ({ ...category, topItems: [...category.topItems] }));
  let moved = 0;
  for (const item of trashed) {
    const category = categoryOf(categories, item.path);
    if (!category || category.id === 'trash') continue;
    const size = Math.min(item.size, category.size);
    category.size -= size;
    category.topItems = category.topItems.filter((entry) => entry.path !== item.path && !isInside(entry.path, item.path));
    moved += size;
  }

  if (moved > 0) {
    const trash = categories.find((category) => category.id === 'trash');
    if (trash) trash.size += moved;
    else categories.push({ id: 'trash', size: moved, measurement: 'walked', paths: [], topItems: [] });
  }

  const unmeasured = categories.filter((category) => category.id === 'unmeasured');
  const measured = categories
    .filter((category) => category.id !== 'unmeasured' && category.size > 0)
    .sort((a, b) => b.size - a.size);
  return { ...map, categories: [...measured, ...unmeasured] };
}
