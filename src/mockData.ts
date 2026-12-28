import type { AppLeftover, AppUsage, CleanableItem, DuplicateGroup, InstalledApp, ScanResult, StorageCategory, StorageCategoryId, StorageEntry, StorageGrowth, StorageMap, SystemStats } from './types';

// Sample data for opening the interface in a browser, where Electron's API does not exist.

const GB = 1024 ** 3;
const DAY = 24 * 60 * 60 * 1000;

export const createMockStats = (): SystemStats => {
  const isWin = typeof navigator !== 'undefined' && (navigator.platform?.includes('Win') || navigator.userAgent?.includes('Windows'));
  return {
    cpu: { 
      usagePercent: 18.4, 
      model: isWin ? 'Intel Core i7 / AMD Ryzen' : 'Apple M3 Pro', 
      cores: 12, 
      loadAverage: [1.8, 2.1, 1.9] 
    },
    memory: {
      totalBytes: 32 * 1024 * 1024 * 1024,
      usedBytes: 16.5 * 1024 * 1024 * 1024,
      freeBytes: 15.5 * 1024 * 1024 * 1024,
      activeBytes: 9.9 * GB,
      wiredBytes: 4.1 * GB,
      compressedBytes: 2.5 * GB,
      usagePercent: 51.5,
    },
    storage: {
      totalBytes: 512 * 1024 * 1024 * 1024,
      usedBytes: 312 * 1024 * 1024 * 1024,
      freeBytes: 200 * 1024 * 1024 * 1024,
      usagePercent: 60.9,
      mountPoint: isWin ? 'C:\\' : '/',
      diskName: isWin ? 'Local Disk (C:)' : 'Macintosh HD',
    },
    uptime: 432000,
    osVersion: isWin ? 'Windows 11 Pro' : 'macOS 15.0 Sequoia',
    hostname: isWin ? 'DESKTOP-PC' : 'MacBook-Pro.local',
    platform: isWin ? 'win32' : 'darwin',
    osType: isWin ? 'Windows' : 'macOS',
  };
};

function item(category: string, id: string, path: string, gigabytes: number, extra: Partial<CleanableItem> = {}): CleanableItem {
  return { id, name: path.split('/').pop() ?? path, category, path, size: gigabytes * GB, selected: true, safeToDelete: true, ...extra };
}

function group(category: string, id: string, path: string, children: Array<[string, number]>, selected = true): CleanableItem {
  const subItems = children.map(([name, size]) => item(category, `${id}_${name}`, `${path}/${name}`, size, { selected }));
  return item(category, id, path, children.reduce((sum, [, size]) => sum + size, 0), { selected, subItems, itemCount: subItems.length });
}

function result(category: string, items: CleanableItem[]): ScanResult {
  return {
    category,
    title: category,
    items,
    totalSize: items.reduce((sum, entry) => sum + entry.size, 0),
    itemCount: items.reduce((sum, entry) => sum + (entry.subItems?.length ?? 1), 0),
    scannedAt: Date.now(),
  };
}

export function createMockScan() {
  const home = '/Users/me';
  const library = `${home}/Library`;
  const duplicates: DuplicateGroup[] = [
    ['wedding-video.mp4', 2.3, 'Movies', 'Downloads'],
    ['project-assets.zip', 0.9, 'Documents', 'Desktop'],
  ].map(([name, size, kept, copy]) => ({
    hash: String(name),
    size: Number(size) * GB,
    totalWastedSize: Number(size) * GB,
    files: [kept, copy].map((folder, index) => ({
      path: `${home}/${folder}/${name}`,
      name: String(name),
      lastModified: Date.now() - 90 * DAY,
      isOriginal: index === 0,
      selectedForDeletion: index > 0,
    })),
  }));
  const apps: InstalledApp[] = [
    {
      id: 'com.example.Sketchpad',
      name: 'Sketchpad',
      bundleId: 'com.example.Sketchpad',
      version: '4.2',
      appPath: '/Applications/Sketchpad.app',
      appSize: 1.2 * GB,
      totalSize: 1.6 * GB,
      associatedFiles: [{ path: `${library}/Caches/com.example.Sketchpad`, type: 'cache', size: 0.4 * GB }],
    },
  ];
  return {
    apps,
    system: result('system', [
      group('system', 'user_caches', `${library}/Caches`, [['com.apple.Maps', 1.4], ['com.tinyspeck.slackmacgap', 1.1], ['com.figma.Desktop', 0.7]]),
      group('system', 'system_trash', `${home}/.Trash`, [['old-backup.zip', 1.1]], false),
      group('system', 'user_logs', `${library}/Logs`, [['Adobe', 0.5]]),
    ]),
    developer: result('developer', [
      group('developer', 'xcode_derived_data', `${library}/Developer/Xcode/DerivedData`, [['Shop-abc', 6.1], ['Notes-def', 3.7]]),
      item('developer', 'homebrew_cache', `${library}/Caches/Homebrew`, 1.8),
      item('developer', 'npm_cache', `${home}/.npm/_cacache`, 0.8),
    ]),
    browsers: result('browsers', [
      group('browsers', 'chrome', `${library}/Caches/Google/Chrome`, [['Chrome Disk & Media Cache', 1.2], ['Chrome Code Cache', 0.2]]),
      group('browsers', 'safari', `${library}/Caches/com.apple.Safari`, [['Safari Web Cache', 0.7]]),
    ]),
    photos: result('photos', [
      item('photos', 'spotify_media_cache', `${library}/Caches/com.spotify.client/Data`, 1.2),
      item('photos', 'imovie_cache', `${library}/Caches/com.apple.iMovieApp`, 0.4),
    ]),
    cloud: result('cloud', [
      item('cloud', 'icloud_drive', `${library}/Mobile Documents/com~apple~CloudDocs`, 4.2, { name: 'iCloud Drive', selected: false }),
    ]),
    largeFiles: result('large_files', [
      item('large_files', 'large_1', `${home}/Movies/screen-recording.mov`, 6.4, { selected: false, lastModified: Date.now() - 240 * DAY }),
      item('large_files', 'large_2', `${home}/Downloads/ubuntu.iso`, 5.7, { selected: false, lastModified: Date.now() - 370 * DAY }),
      item('large_files', 'large_3', `${home}/Documents/backup-old.zip`, 0.3, { selected: false, lastModified: Date.now() - 150 * DAY }),
    ]),
    duplicates,
  };
}

export function createMockStorageMap(): StorageMap {
  const home = '/Users/me';
  const entries = (folder: string, items: Array<[string, number]>, trashable = true) =>
    items.map(([name, size]) => ({ name, path: `${folder}/${name}`, size: size * GB, isDirectory: true, trashable }));
  const category = (id: StorageCategoryId, size: number, topItems: StorageEntry[] = []): StorageCategory => ({
    id,
    size: size * GB,
    measurement: topItems.length > 0 ? 'walked' : 'volume',
    paths: [],
    topItems,
  });
  return {
    totalBytes: 512 * GB,
    usedBytes: 312 * GB,
    freeBytes: 200 * GB,
    categories: [
      category('developer', 71, entries(`${home}/Library/Developer`, [['iOS DeviceSupport', 24], ['CoreSimulator', 18], ['node_modules', 12], ['DerivedData', 9.8], ['Gradle', 4.6]])),
      category('applications', 64, entries('/Applications', [['Xcode.app', 22], ['Photoshop.app', 11], ['Final Cut Pro.app', 9], ['Docker.app', 8], ['Figma.app', 5]], false)),
      category('personal', 58, entries(home, [['Movies', 21], ['Downloads', 15], ['Documents', 12], ['Projects', 7], ['Desktop', 3]])),
      category('macos', 48),
      category('app_data', 38, entries(`${home}/Library/Application Support`, [['MobileSync', 17], ['WhatsApp', 9], ['Mail', 7]])),
      category('caches', 16, entries(`${home}/Library/Caches`, [['Google', 6], ['Spotify', 5], ['Homebrew', 2]])),
      category('unmeasured', 17),
    ],
    fullDiskAccess: 'denied',
    scannedAt: Date.now() - DAY,
    durationMs: 48000,
  };
}

export const createMockGrowth = (): StorageGrowth => ({
  since: Date.now() - 7 * DAY,
  categories: { developer: 6.1 * GB, personal: 3.4 * GB, app_data: -1.2 * GB, caches: 0.8 * GB },
  items: [
    { path: '/Users/me/Library/Developer/DerivedData', name: 'DerivedData', growth: 6.1 * GB },
    { path: '/Users/me/Downloads', name: 'Downloads', growth: 3.4 * GB },
    { path: '/Users/me/Library/Caches/Google', name: 'Google', growth: 0.8 * GB },
  ],
});

export const createMockLeftovers = (): AppLeftover[] => [
  {
    id: 'com.example.Chatter',
    name: 'Chatter',
    totalSize: 1.2 * GB,
    files: [
      { path: '/Users/me/Library/Application Support/Chatter', type: 'support', size: 0.9 * GB },
      { path: '/Users/me/Library/Caches/com.example.Chatter', type: 'cache', size: 0.3 * GB },
    ],
  },
  {
    id: 'com.example.Paint',
    name: 'Paint',
    totalSize: 0.1 * GB,
    files: [{ path: '/Users/me/Library/Containers/com.example.Paint', type: 'container', size: 0.1 * GB }],
  },
];

export const createMockUsage = (): AppUsage[] => [
  { name: 'Google Chrome', cpuPercent: 7.2, memoryBytes: 3.1 * GB },
  { name: 'Xcode', cpuPercent: 4.8, memoryBytes: 2.6 * GB },
  { name: 'Docker', cpuPercent: 2.1, memoryBytes: 2.2 * GB },
  { name: 'Figma', cpuPercent: 1.4, memoryBytes: 1.3 * GB },
  { name: 'Spotify', cpuPercent: 0.6, memoryBytes: 0.4 * GB },
];
