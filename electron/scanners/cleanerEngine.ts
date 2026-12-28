import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { shell } from 'electron';
import { getPathSize, isPathSafe, pathExists } from './fsUtils';
import { CleanResult } from '../types';
import { canRemoveDirectly, isPermissionError, trashWithFinder } from './finderTrash';

/** Whether the item is already in the user's macOS Trash, where moving it again would do nothing. */
function isInMacTrash(targetPath: string): boolean {
  return path.resolve(targetPath).startsWith(path.join(os.homedir(), '.Trash') + path.sep);
}

export async function cleanPaths(paths: string[], permanently = false): Promise<CleanResult> {
  let freedBytes = 0;
  let trashedBytes = 0;
  const errors: string[] = [];
  const cleanedPaths: string[] = [];
  const notes: string[] = [];
  // macOS: items the user's own permissions cannot remove, retried through Finder at the end.
  const needFinder: Array<{ path: string; size: number }> = [];
  const isMac = process.platform === 'darwin';

  for (const targetPath of paths) {
    try {
      if (!isPathSafe(targetPath)) {
        errors.push(`Skipped protected path: ${targetPath}`);
        continue;
      }

      if (!(await pathExists(targetPath))) {
        cleanedPaths.push(targetPath);
        continue;
      }

      if (!permanently && isMac && isInMacTrash(targetPath)) {
        errors.push(`Already in the Trash: ${targetPath}. Delete it permanently to free its space.`);
        continue;
      }

      const size = await getPathSize(targetPath);

      // Never start a permanent delete that would stop halfway for lack of permission.
      if (permanently && isMac && !(await canRemoveDirectly(targetPath))) {
        needFinder.push({ path: targetPath, size });
        continue;
      }

      try {
        if (permanently) {
          await fs.promises.rm(targetPath, { recursive: true, force: true });
        } else {
          await shell.trashItem(targetPath);
        }
      } catch (err) {
        if (isMac && isPermissionError(err)) {
          needFinder.push({ path: targetPath, size });
          continue;
        }
        throw err;
      }
      if (permanently) freedBytes += size;
      else trashedBytes += size;
      cleanedPaths.push(targetPath);
    } catch (err: any) {
      errors.push(`Failed to remove ${targetPath}: ${err?.message || 'Unknown error'}`);
    }
  }

  if (needFinder.length > 0) {
    const result = await trashWithFinder(needFinder.map((item) => item.path));
    const reasons = new Map(result.failed.map((failure) => [failure.path, failure.reason]));
    for (const item of needFinder) {
      // Check the disk rather than Finder's report: a cancelled password can stop it halfway.
      if (!(await pathExists(item.path))) {
        // Finder only moves items to the Trash, also when a permanent delete was asked for.
        trashedBytes += item.size;
        cleanedPaths.push(item.path);
      } else {
        errors.push(`Failed to remove ${item.path}: ${reasons.get(item.path) ?? 'macOS did not allow it'}`);
      }
    }
    const moved = needFinder.length - needFinder.filter((item) => reasons.has(item.path)).length;
    if (permanently && moved > 0) {
      notes.push(`${moved} item(s) needed an administrator password, so Finder moved them to the Trash instead of deleting them.`);
    }
  }

  return {
    success: errors.length === 0,
    freedBytes,
    trashedBytes,
    cleanedPaths,
    errors,
    ...(notes.length > 0 ? { notes } : {}),
  };
}
