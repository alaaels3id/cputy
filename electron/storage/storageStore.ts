/** The last storage map and the sizes from earlier ones, saved in the app's own data folder. */
import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import type { StorageGrowth, StorageMap } from '../types';
import { addSnapshot, measureGrowth, takeSnapshot, type StorageSnapshot } from './storageGrowth';
import { TOP_ITEMS } from './storageMap';

const mapFile = () => path.join(app.getPath('userData'), 'storage-map.json');
const historyFile = () => path.join(app.getPath('userData'), 'storage-history.json');

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.promises.readFile(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

async function readHistory(): Promise<StorageSnapshot[]> {
  const history = await readJson<StorageSnapshot[]>(historyFile());
  return Array.isArray(history) ? history : [];
}

export const readStorageMap = () => readJson<StorageMap>(mapFile());

/** Replaces the saved map, without counting it as a new analysis. */
export async function writeStorageMap(map: StorageMap): Promise<void> {
  await fs.promises.writeFile(mapFile(), JSON.stringify(map));
}

/** Saves the result of an analysis. A failure is logged: the map can still be shown. */
export async function saveAnalysis(map: StorageMap): Promise<void> {
  try {
    await writeStorageMap(map);
    await fs.promises.writeFile(historyFile(), JSON.stringify(addSnapshot(await readHistory(), takeSnapshot(map))));
  } catch (err) {
    console.warn('[CPUTY] Could not save the storage map:', err);
  }
}

/** What grew between an earlier analysis and the saved map, or null when there is nothing to compare. */
export async function readStorageGrowth(): Promise<StorageGrowth | null> {
  const map = await readStorageMap();
  return map && measureGrowth(map, await readHistory(), TOP_ITEMS);
}
