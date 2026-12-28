import type { CleanableItem, StorageCategoryId, StorageMap } from '../types';
import type { DiskSegment } from '../ui';

export interface DiskUsage {
  totalBytes: number;
  usedBytes: number;
}

const TOP_TONES = ['disk-1', 'disk-2', 'disk-3', 'disk-4', 'disk-5'] as const;

interface Labels {
  used: string;
  other: string;
  reclaim: string;
  free: string;
  categories: Record<StorageCategoryId, { name: string }>;
}

function isInside(itemPath: string, folder: string): boolean {
  return itemPath === folder || itemPath.startsWith(`${folder}/`) || itemPath.startsWith(`${folder}\\`);
}

/** The category whose folder holds the item most closely, so a cache inside a developer folder counts as developer. */
function categoryOf(item: CleanableItem, map: StorageMap): StorageCategoryId | undefined {
  let best: { id: StorageCategoryId; length: number } | undefined;
  for (const category of map.categories) {
    for (const folder of category.paths) {
      if (isInside(item.path, folder) && folder.length > (best?.length ?? 0)) best = { id: category.id, length: folder.length };
    }
  }
  return best?.id;
}

/**
 * The disk as segments: what fills it, what can be freed, and what is free. The items that can be
 * freed are taken out of their own category, so no byte is drawn twice. Without a saved storage map,
 * used space is one segment.
 */
export function diskSegments(disk: DiskUsage, reclaimable: CleanableItem[], map: StorageMap | null, labels: Labels): DiskSegment[] {
  const reclaimBytes = Math.min(disk.usedBytes, reclaimable.reduce((sum, item) => sum + item.size, 0));
  const keptBytes = disk.usedBytes - reclaimBytes;
  const ends: DiskSegment[] = [
    { id: 'reclaim', label: labels.reclaim, bytes: reclaimBytes, tone: 'reclaim' },
    { id: 'free', label: labels.free, bytes: Math.max(0, disk.totalBytes - disk.usedBytes), tone: 'free' },
  ];
  if (!map) return [{ id: 'used', label: labels.used, bytes: keptBytes, tone: 'disk-4' }, ...ends];

  const taken = new Map<StorageCategoryId, number>();
  for (const item of reclaimable) {
    const id = categoryOf(item, map);
    if (id) taken.set(id, (taken.get(id) ?? 0) + item.size);
  }
  const top = map.categories
    .filter((category) => category.id !== 'unmeasured')
    .map((category) => ({ id: category.id, bytes: Math.max(0, category.size - (taken.get(category.id) ?? 0)) }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, TOP_TONES.length);
  const topBytes = top.reduce((sum, category) => sum + category.bytes, 0);
  // The map can be older than the disk's current usage: never draw more than is in use now.
  const scale = topBytes > keptBytes ? keptBytes / topBytes : 1;
  return [
    ...top.map((category, index) => ({
      id: category.id,
      label: labels.categories[category.id].name,
      bytes: category.bytes * scale,
      tone: TOP_TONES[index],
    })),
    { id: 'other', label: labels.other, bytes: Math.max(0, keptBytes - topBytes), tone: 'disk-6' },
    ...ends,
  ];
}
