import { CleanableItem } from '../types';

/**
 * Returns the items to clean for the given selection.
 * A group that has sub-items contributes only its selected sub-items, never its own
 * folder path, so selecting "User Logs" clears the logs inside it rather than the folder itself.
 */
export function collectSelectedItems(items: CleanableItem[], selectedIds: Set<string>): CleanableItem[] {
  const result: CleanableItem[] = [];
  for (const item of items) {
    if (item.subItems && item.subItems.length > 0) {
      result.push(...item.subItems.filter((sub) => selectedIds.has(sub.id)));
    } else if (selectedIds.has(item.id)) {
      result.push(item);
    }
  }
  return result;
}

/**
 * Initial selection taken from each item's `selected` flag set by the scanner.
 */
export function initialSelection(items: CleanableItem[] | undefined): Set<string> {
  const ids = new Set<string>();
  for (const item of items ?? []) {
    if (item.selected) ids.add(item.id);
    item.subItems?.forEach((sub) => {
      if (sub.selected) ids.add(sub.id);
    });
  }
  return ids;
}
