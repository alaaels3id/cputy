import type { CleanableItem, ScanResult } from '../types';

/**
 * What a listed item stands for: a group with sub-items is only its sub-items, never its own folder
 * path, so selecting "Logs" clears the logs inside it rather than the folder itself.
 */
export function itemsInside(item: CleanableItem): CleanableItem[] {
  return item.subItems && item.subItems.length > 0 ? item.subItems : [item];
}

/** Items the scanner marked as safe to select from the start. */
export function defaultItems(result: ScanResult | null): CleanableItem[] {
  return (result?.items ?? []).flatMap(itemsInside).filter((item) => item.selected);
}

export function totalSize(items: ReadonlyArray<{ size: number }>): number {
  return items.reduce((sum, item) => sum + item.size, 0);
}

/** A copy of the set with the ids added or removed. */
export function withIds(set: ReadonlySet<string>, ids: string[], present: boolean): Set<string> {
  const next = new Set(set);
  ids.forEach((id) => (present ? next.add(id) : next.delete(id)));
  return next;
}
