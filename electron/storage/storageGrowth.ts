/**
 * What grew on the disk since about a week ago, from sizes kept after each analysis.
 * Pure functions; storageStore.ts reads and writes the files.
 */
import type { StorageCategoryId, StorageGrowth, StorageMap } from '../types';

const DAY = 24 * 60 * 60 * 1000;
const KEEP_FOR = 35 * DAY;
/** Analyses closer than this say nothing about growth. */
const MIN_AGE = 0.8 * DAY;
/** Smaller changes are everyday noise. */
const MIN_ITEM_GROWTH = 100 * 1024 * 1024;
const MAX_ITEMS = 5;

export interface StorageSnapshot {
  scannedAt: number;
  fullDiskAccess: StorageMap['fullDiskAccess'];
  categories: Array<{ id: StorageCategoryId; size: number; items: Array<{ path: string; size: number }> }>;
}

export function takeSnapshot(map: StorageMap): StorageSnapshot {
  return {
    scannedAt: map.scannedAt,
    fullDiskAccess: map.fullDiskAccess,
    categories: map.categories
      // What could not be measured is a remainder, so its changes mean nothing.
      .filter((category) => category.id !== 'unmeasured')
      .map(({ id, size, topItems }) => ({ id, size, items: topItems.map((item) => ({ path: item.path, size: item.size })) })),
  };
}

/** Adds a snapshot, keeping the last one of each day and dropping the old ones. */
export function addSnapshot(history: StorageSnapshot[], snapshot: StorageSnapshot): StorageSnapshot[] {
  const day = new Date(snapshot.scannedAt).toDateString();
  return [
    ...history.filter(
      ({ scannedAt }) => new Date(scannedAt).toDateString() !== day && snapshot.scannedAt - scannedAt < KEEP_FOR
    ),
    snapshot,
  ];
}

/** The snapshot nearest to a week before the map, or null when none can be compared with it. */
function findBaseline(map: StorageMap, history: StorageSnapshot[]): StorageSnapshot | null {
  const distance = (snapshot: StorageSnapshot) => Math.abs(map.scannedAt - snapshot.scannedAt - 7 * DAY);
  const comparable = history.filter(
    (snapshot) =>
      map.scannedAt - snapshot.scannedAt >= MIN_AGE &&
      // With another level of access other folders are readable, which would look like growth.
      snapshot.fullDiskAccess === map.fullDiskAccess
  );
  return comparable.sort((a, b) => distance(a) - distance(b))[0] ?? null;
}

/** @param listLimit How many items a category lists at most. */
export function measureGrowth(map: StorageMap, history: StorageSnapshot[], listLimit: number): StorageGrowth | null {
  const baseline = findBaseline(map, history);
  if (!baseline) return null;

  const categories: StorageGrowth['categories'] = {};
  const items: StorageGrowth['items'] = [];
  for (const category of map.categories) {
    if (category.id === 'unmeasured') continue;
    const before = baseline.categories.find(({ id }) => id === category.id);
    categories[category.id] = category.size - (before?.size ?? 0);

    const sizes = new Map(before?.items.map((item) => [item.path, item.size]));
    // An item missing from a full list was at most as big as the smallest one listed.
    const unlisted = before && before.items.length >= listLimit ? Math.min(...before.items.map((item) => item.size)) : 0;
    for (const { path, name, size } of category.topItems) {
      const growth = size - (sizes.get(path) ?? unlisted);
      if (growth >= MIN_ITEM_GROWTH) items.push({ path, name, growth });
    }
  }
  items.sort((a, b) => b.growth - a.growth);
  return { since: baseline.scannedAt, categories, items: items.slice(0, MAX_ITEMS) };
}
