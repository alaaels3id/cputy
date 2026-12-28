import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';
// Type-only import: the sandboxed preload may only require 'electron' at runtime.
import type { AppUpdateStatus, CPUTYAPI, ScanProgressEvent, ScheduledScanResults } from './types';

const api: CPUTYAPI = {
  getSystemStats: () => ipcRenderer.invoke('get-system-stats'),
  getOSInfo: () => ipcRenderer.invoke('get-os-info'),
  platform: process.platform,
  scanSystemJunk: () => ipcRenderer.invoke('scan-system-junk'),
  scanDevJunk: () => ipcRenderer.invoke('scan-dev-junk'),
  scanBrowsers: () => ipcRenderer.invoke('scan-browsers'),
  scanPhotosJunk: () => ipcRenderer.invoke('scan-photos-junk'),
  scanCloudAndLarge: (minSizeBytes?: number) => ipcRenderer.invoke('scan-cloud-and-large', minSizeBytes),
  scanDuplicates: (targetDir?: string) => ipcRenderer.invoke('scan-duplicates', targetDir),
  scanInstalledApps: () => ipcRenderer.invoke('scan-installed-apps'),
  scanLeftovers: () => ipcRenderer.invoke('scan-leftovers'),
  cleanItems: (paths: string[], permanently?: boolean) => ipcRenderer.invoke('clean-items', paths, permanently),
  getAppUsage: () => ipcRenderer.invoke('get-app-usage'),
  purgeRAM: (elevated?: boolean) => ipcRenderer.invoke('purge-ram', elevated),
  revealInFinder: (filePath: string) => ipcRenderer.invoke('reveal-in-finder', filePath),
  selectFolderDialog: () => ipcRenderer.invoke('select-folder-dialog'),
  getNotificationSettings: () => ipcRenderer.invoke('get-notification-settings'),
  updateNotificationSettings: (settings) => ipcRenderer.invoke('update-notification-settings', settings),
  testNotification: () => ipcRenderer.invoke('test-notification'),
  cancelScans: () => ipcRenderer.invoke('cancel-scans'),
  onScanProgress: (callback) => {
    const subscription = (_event: IpcRendererEvent, data: ScanProgressEvent) => callback(data);
    ipcRenderer.on('scan-progress', subscription);
    return () => {
      ipcRenderer.removeListener('scan-progress', subscription);
    };
  },
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  startDownloadUpdate: () => ipcRenderer.invoke('download-update'),
  quitAndInstallUpdate: () => ipcRenderer.invoke('quit-and-install-update'),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getFullDiskAccessStatus: () => ipcRenderer.invoke('get-full-disk-access-status'),
  openWindowsAppsSettings: () => ipcRenderer.invoke('open-windows-apps-settings'),
  openFullDiskAccessSettings: () => ipcRenderer.invoke('open-full-disk-access-settings'),
  openLogsFolder: () => ipcRenderer.invoke('open-logs-folder'),
  scanStorage: () => ipcRenderer.invoke('scan-storage'),
  getSavedStorageMap: () => ipcRenderer.invoke('get-saved-storage-map'),
  getStorageGrowth: () => ipcRenderer.invoke('get-storage-growth'),
  listStorageFolder: (folderPath) => ipcRenderer.invoke('list-storage-folder', folderPath),
  trashStorageItems: (paths) => ipcRenderer.invoke('trash-storage-items', paths),
  getScanSchedule: () => ipcRenderer.invoke('get-scan-schedule'),
  updateScanSchedule: (changes) => ipcRenderer.invoke('update-scan-schedule', changes),
  onScheduledScan: (callback) => {
    const subscription = (_event: IpcRendererEvent, results: ScheduledScanResults) => callback(results);
    ipcRenderer.on('scheduled-scan', subscription);
    return () => {
      ipcRenderer.removeListener('scheduled-scan', subscription);
    };
  },
  getUpdateStatus: () => ipcRenderer.invoke('get-update-status'),
  onUpdateStatusChange: (callback) => {
    const subscription = (_event: IpcRendererEvent, status: AppUpdateStatus) => callback(status);
    ipcRenderer.on('update-status-changed', subscription);
    return () => {
      ipcRenderer.removeListener('update-status-changed', subscription);
    };
  },
};

contextBridge.exposeInMainWorld('cputyAPI', api);

