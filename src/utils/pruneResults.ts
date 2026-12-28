import { AppLeftover, CleanableItem, DuplicateGroup, InstalledApp, ScanResult } from '../types';

/**
 * Helpers that drop already-cleaned paths from scan results, so the UI can update
 * right after a clean without rerunning every scan.
 */

function pruneItem(item: CleanableItem, cleaned: Set<string>): CleanableItem | null {
  if (item.subItems && item.subItems.length > 0) {
    const subItems = item.subItems.filter((sub) => !cleaned.has(sub.path));
    if (subItems.length === 0) return null;
    if (subItems.length === item.subItems.length) return item;
    return {
      ...item,
      subItems,
      itemCount: subItems.length,
      size: subItems.reduce((acc, sub) => acc + sub.size, 0),
    };
  }
  return cleaned.has(item.path) ? null : item;
}

export function pruneScanResult(result: ScanResult | null, cleaned: Set<string>): ScanResult | null {
  if (!result) return result;
  const items = result.items
    .map((item) => pruneItem(item, cleaned))
    .filter((item): item is CleanableItem => item !== null);
  return {
    ...result,
    items,
    totalSize: items.reduce((acc, item) => acc + item.size, 0),
    itemCount: items.reduce((acc, item) => acc + (item.subItems?.length || 1), 0),
  };
}

export function pruneDuplicateGroups(groups: DuplicateGroup[], cleaned: Set<string>): DuplicateGroup[] {
  return groups
    .map((group) => {
      const files = group.files.filter((file) => !cleaned.has(file.path));
      return { ...group, files, totalWastedSize: group.size * Math.max(0, files.length - 1) };
    })
    .filter((group) => group.files.length >= 2);
}

export function pruneInstalledApps(apps: InstalledApp[], cleaned: Set<string>): InstalledApp[] {
  return apps
    .filter((app) => !cleaned.has(app.appPath))
    .map((app) => {
      const associatedFiles = app.associatedFiles.filter((file) => !cleaned.has(file.path));
      if (associatedFiles.length === app.associatedFiles.length) return app;
      return {
        ...app,
        associatedFiles,
        totalSize: app.appSize + associatedFiles.reduce((acc, file) => acc + file.size, 0),
      };
    });
}

export function pruneLeftovers(leftovers: AppLeftover[], cleaned: Set<string>): AppLeftover[] {
  return leftovers
    .map((leftover) => {
      const files = leftover.files.filter((file) => !cleaned.has(file.path));
      return { ...leftover, files, totalSize: files.reduce((acc, file) => acc + file.size, 0) };
    })
    .filter((leftover) => leftover.files.length > 0);
}
