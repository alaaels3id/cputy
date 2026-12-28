/**
 * Decides which files in ~/Library were left behind by apps that are no longer installed.
 * Pure functions; leftoverScanner.ts reads the disk.
 *
 * A wrong answer would offer the files of an app in use, so in doubt an item is not reported:
 *   - it must be named by a bundle identifier, and never one of Apple's;
 *   - nothing from the same vendor may be installed, not even a helper or a background service;
 *   - something must show that an app made it, not a command-line tool or a library.
 */
import type { AppLeftover } from '../types';

export type LeftoverFolder =
  | 'Containers'
  | 'HTTPStorages'
  | 'WebKit'
  | 'Saved Application State'
  | 'Application Support'
  | 'Caches'
  | 'Preferences'
  | 'Logs';

export interface LibraryEntry {
  folder: LeftoverFolder;
  name: string;
}

/** macOS makes these for apps only. The other folders are also used by tools and libraries. */
const MADE_FOR_APPS: ReadonlySet<LeftoverFolder> = new Set(['Containers', 'HTTPStorages', 'WebKit', 'Saved Application State']);

/** Folders where an app may also use its plain name, such as "Application Support/TablePlus". */
const NAMED_BY_APP: ReadonlySet<LeftoverFolder> = new Set(['Application Support', 'Caches', 'Logs']);

export const LEFTOVER_TYPES: Record<LeftoverFolder, AppLeftover['files'][number]['type']> = {
  Containers: 'container',
  HTTPStorages: 'cache',
  WebKit: 'cache',
  'Saved Application State': 'other',
  'Application Support': 'support',
  Caches: 'cache',
  Preferences: 'preference',
  Logs: 'log',
};

const BUNDLE_ID = /^[a-z][a-z0-9-]*(\.[a-z0-9_-]+){2,}$/i;
/** Apple, this app, and Java, which is installed without an app. */
const NEVER = /^(com\.apple|com\.cputy|com\.oracle|net\.java|org\.openjdk)(\.|$)/i;
/** Words that do not tell which app it is. */
const GENERIC = /^(app|apps|application|browser|client|desktop|desktopclient|electron|github|googlecode|helper|mac|macos|main|osx|shared|task|todesktop)$/i;

/** The bundle identifier in an entry's name, or null when it has none. */
export function bundleIdOf({ folder, name }: LibraryEntry): string | null {
  let id = name;
  if (folder === 'Preferences') {
    if (!name.endsWith('.plist')) return null;
    id = name.slice(0, -'.plist'.length);
  } else if (folder === 'Saved Application State') {
    id = name.replace(/\.savedState$/, '');
  } else if (folder === 'HTTPStorages') {
    id = name.replace(/\.binarycookies$/, '');
  }
  id = id.replace(/^maccatalyst\./, '');
  return BUNDLE_ID.test(id) && !NEVER.test(id) ? id : null;
}

const vendorOf = (id: string) => id.toLowerCase().split('.').slice(0, 2).join('.');
const appKeyOf = (id: string) => id.toLowerCase().split('.').slice(0, 3).join('.');

/** A readable name from an identifier: "com.tinyapp.TablePlus" is "TablePlus". */
export function appNameOf(id: string): string {
  const [, vendor, product] = id.split('.');
  const isReadable = !GENERIC.test(product) && !/\d{4}/.test(product);
  const name = isReadable ? product : vendor;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

interface Installed {
  /** Bundle identifiers of apps, their parts, plug-ins, and background services. */
  bundleIds: Iterable<string>;
  /** Names of the installed apps. */
  appNames: Iterable<string>;
}

export interface LeftoverGroup {
  id: string;
  name: string;
  entries: LibraryEntry[];
}

export function findLeftovers(entries: LibraryEntry[], installed: Installed): LeftoverGroup[] {
  const vendors = new Set([...installed.bundleIds].map(vendorOf));
  const groups = new Map<string, LeftoverGroup>();
  for (const entry of entries) {
    const id = bundleIdOf(entry);
    if (!id || vendors.has(vendorOf(id))) continue;
    const key = appKeyOf(id);
    const group = groups.get(key) ?? { id: id.split('.').slice(0, 3).join('.'), name: appNameOf(id), entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }

  const appNames = [...installed.appNames].map((name) => name.toLowerCase());
  return [...groups.values()]
    .filter((group) => group.entries.some((entry) => MADE_FOR_APPS.has(entry.folder)))
    .map((group) => {
      const name = group.name.toLowerCase();
      if (name.length < 4 || GENERIC.test(name) || appNames.some((other) => other.includes(name))) return group;
      const named = entries.filter((entry) => NAMED_BY_APP.has(entry.folder) && entry.name.toLowerCase() === name);
      return { ...group, entries: [...group.entries, ...named] };
    });
}
