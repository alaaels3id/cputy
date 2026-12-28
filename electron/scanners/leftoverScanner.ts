/** Finds files left in ~/Library by apps that were deleted (macOS). The rules are in leftovers.ts. */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { AppLeftover } from '../types';
import type { ProgressCallback } from '../scanProgress';
import { getPathSize } from './fsUtils';
import { findLeftovers, LEFTOVER_TYPES, type LeftoverFolder, type LibraryEntry } from './leftovers';

const execFileAsync = promisify(execFile);
const MAX_OUTPUT = 100 * 1024 * 1024;
/** Empty containers and a few cookies are not worth a line. */
const MIN_SIZE = 100 * 1024;

const list = (folder: string) => fs.promises.readdir(folder).catch(() => [] as string[]);

/** Every bundle macOS has indexed, wherever it is: apps, plug-ins, and the parts inside them. */
async function indexedBundleIds(): Promise<string[]> {
  const { stdout } = await execFileAsync(
    '/usr/bin/mdfind',
    ['-attr', 'kMDItemCFBundleIdentifier', "kMDItemContentTypeTree == 'com.apple.bundle'"],
    { maxBuffer: MAX_OUTPUT }
  );
  return [...stdout.matchAll(/kMDItemCFBundleIdentifier = (.+)$/gm)].map((match) => match[1].trim()).filter((id) => id !== '(null)');
}

async function indexedAppNames(): Promise<string[]> {
  const { stdout } = await execFileAsync('/usr/bin/mdfind', ["kMDItemContentType == 'com.apple.application-bundle'"], { maxBuffer: MAX_OUTPUT });
  return stdout.split('\n').filter(Boolean).map((app) => path.basename(app, '.app'));
}

/** Identifiers of the apps in the usual folders, read from the apps themselves. */
async function installedApps(home: string): Promise<{ ids: string[]; names: string[] }> {
  const ids: string[] = [];
  const names: string[] = [];
  const read = async (folder: string, depth: number): Promise<void> => {
    for (const name of await list(folder)) {
      const item = path.join(folder, name);
      if (name.endsWith('.app')) {
        names.push(path.basename(name, '.app'));
        const plist = path.join(item, 'Contents/Info.plist');
        const id = await execFileAsync('/usr/bin/plutil', ['-extract', 'CFBundleIdentifier', 'raw', '-o', '-', plist]).catch(() => null);
        if (id) ids.push(id.stdout.trim());
      } else if (depth > 0 && !name.startsWith('.')) {
        await read(item, depth - 1);
      }
    }
  };
  await read('/Applications', 1);
  await read(path.join(home, 'Applications'), 1);
  return { ids, names };
}

/** Background services are named by their vendor, also when they have no app. */
async function serviceIds(home: string): Promise<string[]> {
  const folders = ['/Library/LaunchAgents', '/Library/LaunchDaemons', '/Library/PrivilegedHelperTools', path.join(home, 'Library/LaunchAgents')];
  return (await Promise.all(folders.map(list))).flat().map((name) => name.replace(/\.plist$/, ''));
}

export async function scanLeftovers(onProgress?: ProgressCallback): Promise<AppLeftover[]> {
  if (process.platform !== 'darwin') return [];
  const home = os.homedir();
  const library = path.join(home, 'Library');

  const [indexed, indexedNames, apps, services] = await Promise.all([indexedBundleIds(), indexedAppNames(), installedApps(home), serviceIds(home)]);
  // Without the Spotlight index, an app outside the usual folders would look deleted.
  if (indexedNames.length === 0) throw new Error('Spotlight is off, so installed apps cannot be told from deleted ones.');

  const entries: LibraryEntry[] = [];
  for (const folder of Object.keys(LEFTOVER_TYPES) as LeftoverFolder[]) {
    for (const name of await list(path.join(library, folder))) entries.push({ folder, name });
  }
  const groups = findLeftovers(entries, {
    bundleIds: [...indexed, ...apps.ids, ...services],
    appNames: [...indexedNames, ...apps.names],
  });

  const leftovers: AppLeftover[] = [];
  for (const [index, group] of groups.entries()) {
    onProgress?.(index, groups.length, group.name);
    const files = await Promise.all(
      group.entries.map(async ({ folder, name }) => {
        const target = path.join(library, folder, name);
        return { path: target, type: LEFTOVER_TYPES[folder], size: await getPathSize(target).catch(() => 0) };
      })
    );
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    if (totalSize >= MIN_SIZE) leftovers.push({ id: group.id, name: group.name, files: files.sort((a, b) => b.size - a.size), totalSize });
  }
  return leftovers.sort((a, b) => b.totalSize - a.totalSize);
}
