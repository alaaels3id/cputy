/**
 * The IPC contract shared by the main process, the preload, and the renderer.
 * This is the only definition: src/types re-exports it, so the two sides cannot drift apart.
 * Keep this file free of runtime code and of Node or DOM types.
 */

export type ScanCategory = 
  | 'smart'
  | 'system'
  | 'developer'
  | 'browsers'
  | 'photos'
  | 'cloud'
  | 'large_files'
  | 'duplicates'
  | 'uninstaller'
  | 'monitor'
  | 'speed_test'
  | 'storage'
  | 'settings';

export interface CleanableItem {
  id: string;
  name: string;
  category: string;
  path: string;
  size: number; // in bytes
  selected: boolean;
  safeToDelete: boolean;
  description?: string;
  icon?: string;
  lastModified?: number;
  itemCount?: number;
  subItems?: CleanableItem[];
  metadata?: Record<string, any>;
}

export interface ScanResult {
  category: string;
  title: string;
  totalSize: number;
  itemCount: number;
  items: CleanableItem[];
  scannedAt: number;
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  totalWastedSize: number;
  files: {
    path: string;
    name: string;
    lastModified: number;
    selectedForDeletion: boolean;
    isOriginal: boolean;
  }[];
}

export interface InstalledApp {
  id: string;
  name: string;
  bundleId?: string;
  version?: string;
  icon?: string;
  appPath: string;
  appSize: number;
  totalSize: number;
  associatedFiles: {
    path: string;
    type: 'cache' | 'support' | 'preference' | 'log' | 'container' | 'other';
    size: number;
  }[];
  lastOpened?: number;
  publisher?: string;
  uninstallString?: string;
  quietUninstallString?: string;
}

/** Files an app left in the user's Library after it was deleted. */
export interface AppLeftover {
  /** The app's bundle identifier. */
  id: string;
  name: string;
  files: InstalledApp['associatedFiles'];
  totalSize: number;
}

/** What an app and its helper processes use now. */
export interface AppUsage {
  name: string;
  /** Share of the whole processor, 0 to 100. */
  cpuPercent: number;
  memoryBytes: number;
}

export type PlatformType = 'win32' | 'darwin' | 'linux';

/** Whether macOS lets the app read protected folders (Mail, Messages, Safari, other apps' data). */
export type FullDiskAccessStatus = 'granted' | 'denied' | 'unknown' | 'not-applicable';

export interface OSInfo {
  platform: PlatformType;
  isWindows: boolean;
  isMac: boolean;
  isLinux: boolean;
  osType: 'Windows' | 'macOS' | 'Linux';
  osName: string;
  osVersion: string;
  arch: string;
  hostname: string;
  defaultDiskName: string;
  defaultMountPoint: string;
  deviceType: 'PC' | 'Mac';
}

export interface DiskStats {
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  usagePercent: number;
  mountPoint: string;
  diskName: string;
}

export interface SystemStats {
  cpu: {
    usagePercent: number;
    model: string;
    cores: number;
    loadAverage: number[];
  };
  memory: {
    totalBytes: number;
    usedBytes: number;
    freeBytes: number;
    wiredBytes?: number;
    activeBytes?: number;
    compressedBytes?: number;
    usagePercent: number;
  };
  storage: DiskStats;
  uptime: number;
  osVersion: string;
  hostname: string;
  osInfo?: OSInfo;
  platform?: PlatformType;
  osType?: 'Windows' | 'macOS' | 'Linux';
}

export interface NotificationSettings {
  enabled: boolean;
  sound: boolean;
  notifyOnPurge: boolean;
  notifyOnHighCpu: boolean;
  cpuThreshold: number;
  notifyOnHighRam: boolean;
  ramThreshold: number;
  notifyOnCleanComplete: boolean;
}

/** Scans that report progress over the `scan-progress` channel. */
export type ScanKind =
  | 'system'
  | 'developer'
  | 'browsers'
  | 'photos'
  | 'cloud_large'
  | 'duplicates'
  | 'apps'
  | 'leftovers'
  | 'storage'
  | 'storage_folder';

// ── Storage map ──

export type StorageCategoryId =
  | 'macos' // the operating system's own volumes (System, Preboot, Recovery, Update)
  | 'virtual_memory' // swap and the sleep image
  | 'system_data' // data the OS manages on the data volume
  | 'applications'
  | 'developer'
  | 'caches' // caches, temporary files, and logs
  | 'app_data' // what apps keep for themselves (Application Support, Containers, AppData)
  | 'mail_messages'
  | 'device_backups'
  | 'icloud'
  | 'photos'
  | 'personal' // everything else in the user's own folders
  | 'trash'
  | 'unmeasured'; // used space the scan could not attribute

/** How a category's size was obtained. */
export type StorageMeasurement =
  | 'volume' // read from the volume's own usage, without walking files
  | 'walked' // every file was added up
  | 'partial' // some folders could not be read, so the real size is larger
  | 'remainder'; // used space minus everything measured

export interface StorageEntry {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
  /** Set by the main process: whether this item may be moved to the Trash from the map. */
  trashable?: boolean;
}

export interface TrashStorageResult {
  /** Items now in the Trash (or already gone), with the size the map showed for them. */
  trashed: Array<{ path: string; size: number }>;
  errors: string[];
}

export interface StorageCategory {
  id: StorageCategoryId;
  size: number;
  measurement: StorageMeasurement;
  /** The folders this category covers (empty for volume and remainder categories). */
  paths: string[];
  /** Largest items inside, for drilling down. */
  topItems: StorageEntry[];
}

export interface StorageMap {
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  /** Largest first, `unmeasured` last. */
  categories: StorageCategory[];
  fullDiskAccess: FullDiskAccessStatus;
  scannedAt: number;
  durationMs: number;
}

/** What changed between an earlier analysis and the saved map. */
export interface StorageGrowth {
  /** When the earlier analysis ran: about a week before, or as near to that as there is one. */
  since: number;
  /** Bytes added, or removed when negative. */
  categories: Partial<Record<StorageCategoryId, number>>;
  /** The items that grew most, largest first. */
  items: Array<{ path: string; name: string; growth: number }>;
}

export interface StorageFolder {
  path: string;
  size: number;
  /** Direct children, largest first. */
  children: StorageEntry[];
  unreadableDirectories: number;
}

export interface ScanSchedule {
  frequency: 'off' | 'daily' | 'weekly';
  /** 0 is Sunday. Used when weekly. */
  weekday: number;
  /** 0 to 23, in local time. */
  hour: number;
}

export interface ScanScheduleStatus extends ScanSchedule {
  /** Now when a scan is due and about to start; null when the schedule is off. */
  nextRunAt: number | null;
}

/** What a scheduled scan found, for the cleaning screens. */
export type ScheduledScanResults = Record<'system' | 'developer' | 'browsers' | 'photos', ScanResult | null>;

export interface ScanProgressEvent {
  scan: ScanKind;
  phase: 'started' | 'progress' | 'finished';
  /** Units of work done so far, out of `total`; total is 0 until it is known. */
  completed: number;
  total: number;
  /** Short label of what is being scanned now, e.g. a folder name. */
  currentItem?: string;
}

export type UpdateStatusState = 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';

export interface AppUpdateInfo {
  version: string;
  releaseDate?: string;
  releaseNotes?: string;
  releaseName?: string;
  downloadUrl?: string;
}

export interface AppUpdateProgress {
  percent: number;
  bytesPerSecond: number;
  transferred: number;
  total: number;
}

export interface AppUpdateStatus {
  state: UpdateStatusState;
  currentVersion: string;
  updateInfo?: AppUpdateInfo;
  progress?: AppUpdateProgress;
  error?: string;
}

export interface CleanResult {
  success: boolean;
  /** Space the disk got back: items deleted permanently. */
  freedBytes: number;
  /** Items moved to the Trash. Their space comes back only when the Trash is emptied. */
  trashedBytes: number;
  /** Paths that are gone after the clean: removed now, or already missing. */
  cleanedPaths: string[];
  errors: string[];
  /** Things the user should know that are not errors, e.g. items moved to the Trash instead of deleted. */
  notes?: string[];
}

export interface CPUTYAPI {
  getSystemStats: () => Promise<SystemStats>;
  getOSInfo: () => Promise<OSInfo>;
  platform: string;
  scanSystemJunk: () => Promise<ScanResult>;
  scanDevJunk: () => Promise<ScanResult>;
  scanBrowsers: () => Promise<ScanResult>;
  scanPhotosJunk: () => Promise<ScanResult>;
  scanCloudAndLarge: (minSizeBytes?: number) => Promise<{ cloud: ScanResult; largeFiles: ScanResult }>;
  scanDuplicates: (targetDir?: string) => Promise<DuplicateGroup[]>;
  scanInstalledApps: () => Promise<InstalledApp[]>;
  /** Files of deleted apps. macOS only: elsewhere the list is empty. */
  scanLeftovers: () => Promise<AppLeftover[]>;
  cleanItems: (paths: string[], permanently?: boolean) => Promise<CleanResult>;
  /** The apps that use most of the processor and memory. Takes about two seconds. */
  getAppUsage: () => Promise<AppUsage[]>;
  purgeRAM: (elevated?: boolean) => Promise<{ success: boolean; message: string }>;
  revealInFinder: (filePath: string) => Promise<void>;
  selectFolderDialog: () => Promise<string | null>;
  getNotificationSettings: () => Promise<NotificationSettings>;
  updateNotificationSettings: (settings: Partial<NotificationSettings>) => Promise<NotificationSettings>;
  testNotification: () => Promise<boolean>;
  onScanProgress: (callback: (event: ScanProgressEvent) => void) => () => void;
  /** Cancels this window's running scans; they reject and keep the previous results. Returns how many. */
  cancelScans: () => Promise<number>;
  checkForUpdates?: () => Promise<AppUpdateStatus>;
  startDownloadUpdate?: () => Promise<boolean>;
  quitAndInstallUpdate?: () => Promise<void>;
  getAppVersion?: () => Promise<string>;
  getFullDiskAccessStatus: () => Promise<FullDiskAccessStatus>;
  openFullDiskAccessSettings: () => Promise<void>;
  /** Windows only: opens the system's list of installed apps, where each can be uninstalled. */
  openWindowsAppsSettings: () => Promise<void>;
  openLogsFolder: () => Promise<void>;
  scanStorage: () => Promise<StorageMap>;
  getSavedStorageMap: () => Promise<StorageMap | null>;
  /** Null until two analyses at least a day apart can be compared. */
  getStorageGrowth: () => Promise<StorageGrowth | null>;
  listStorageFolder: (folderPath: string) => Promise<StorageFolder>;
  trashStorageItems: (paths: string[]) => Promise<TrashStorageResult>;
  getScanSchedule: () => Promise<ScanScheduleStatus>;
  updateScanSchedule: (changes: Partial<ScanSchedule>) => Promise<ScanScheduleStatus>;
  onScheduledScan: (callback: (results: ScheduledScanResults) => void) => () => void;
  getUpdateStatus?: () => Promise<AppUpdateStatus>;
  onUpdateStatusChange?: (callback: (status: AppUpdateStatus) => void) => () => void;
}

declare global {
  interface Window {
    cputyAPI: CPUTYAPI;
  }
}

