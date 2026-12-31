import { isWin } from './platform';
import { cleaningEn } from './cleaning';
import { screensEn } from './screens';
import { storageMapEn } from './storageMap';

/**
 * English text, and the source of truth for the keys: `ar.ts` must define every one of them.
 */
export const en = {
  appName: 'CPUTY',
  smartScan: 'Smart Scan',
  systemJunk: 'System Junk',
  developerJunk: 'Developer Junk',
  browsersPrivacy: 'Browsers & Privacy',
  photosMedia: 'Photos & Media',
  cloudLarge: 'Cloud & Large Files',
  duplicateFinder: 'Duplicate Finder',
  appUninstaller: 'App Uninstaller',
  systemHealth: 'System Health',
  preferencesLogs: 'Preferences & Logs',

  sectionCleanup: 'Cleanup',
  sectionProtection: 'Protection',
  sectionSpeed: 'Speed',
  sectionFiles: 'Files',
  sectionApplications: 'Apps',

  rescan: 'Rescan',

  macintoshHD: isWin ? 'Local Disk (C:)' : 'Macintosh HD',

  searchFilesPlaceholder: 'Search files...',

  chooseFolderToScan: 'Choose Folder to Scan',

  dismiss: 'Dismiss',
  fullDiskAccessTitle: 'Some folders are hidden from scans',
  fullDiskAccessBody: 'Without Full Disk Access, macOS keeps CPUTY out of folders such as Mail, Messages, and Safari, so the sizes shown are lower than the real ones. After you turn it on, quit and reopen CPUTY. If it is already on, remove CPUTY from the list and add it again.',
  fullDiskAccessOpenSettings: 'Open Settings',
  fullDiskAccessNotNow: 'Not now',
  revealInFinder: isWin ? 'Reveal in File Explorer' : 'Reveal in Finder',
  selectAll: 'Select All',

  speedTest: 'Internet Speed',

  // Text that used to be written inside the views.
  junkFound: (size: string) => `${size} Found`,
  systemEmptyDesc: isWin ? 'Your Windows system caches and logs are completely clean.' : 'Your system caches and logs are completely clean.',
  developerEmptyDesc: 'No residual developer caches or build artifacts found.',
  browsersEmptyDesc: 'Web browser caches, cookies & tracking artifacts are completely clean.',
  photosEmptyDesc: 'No unnecessary photo renders or media scratch buffers found.',
  largeFilesEmptyDesc: 'No files match the active size and name filter.',
  changeFolder: 'Change Folder',
  duplicatesEmptyTitle: 'No Duplicate Files Detected',
  duplicatesEmptyDesc: 'No duplicate clones or matching checksum files found in selected folders.',
  uninstallTitle: (count: number, name: string) => (count === 1 ? `Uninstall ${name}` : `Uninstall ${count} Applications`),
  uninstallDesc: 'Completely remove application bundles, preferences, caches, and leftover files',

  storageMap: storageMapEn,
  cleaning: cleaningEn,
  screens: screensEn,
};
