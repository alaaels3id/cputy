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
export type ScanKind = 'system' | 'developer' | 'browsers' | 'photos' | 'cloud_large' | 'duplicates' | 'apps';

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
  freedBytes: number;
  /** Paths that are gone after the clean: removed now, or already missing. */
  cleanedPaths: string[];
  errors: string[];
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
  cleanItems: (paths: string[], permanently?: boolean) => Promise<CleanResult>;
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
  openLogsFolder: () => Promise<void>;
  getUpdateStatus?: () => Promise<AppUpdateStatus>;
  onUpdateStatusChange?: (callback: (status: AppUpdateStatus) => void) => () => void;
}

declare global {
  interface Window {
    cputyAPI: CPUTYAPI;
  }
}

