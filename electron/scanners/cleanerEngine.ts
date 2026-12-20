import * as fs from 'fs';
import { shell } from 'electron';
import { getPathSize, isPathSafe, pathExists } from './fsUtils';
import { CleanResult } from '../types';

export async function cleanPaths(paths: string[], permanently = false): Promise<CleanResult> {
  let freedBytes = 0;
  const errors: string[] = [];
  const cleanedPaths: string[] = [];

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

      const size = await getPathSize(targetPath);

      if (permanently) {
        await fs.promises.rm(targetPath, { recursive: true, force: true });
      } else {
        await shell.trashItem(targetPath);
      }
      freedBytes += size;
      cleanedPaths.push(targetPath);
    } catch (err: any) {
      errors.push(`Failed to remove ${targetPath}: ${err?.message || 'Unknown error'}`);
    }
  }

  return {
    success: errors.length === 0,
    freedBytes,
    cleanedPaths,
    errors,
  };
}
