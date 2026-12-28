import { app, BrowserWindow, shell, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

process.on('uncaughtException', (err) => {
  console.error('[CPUTY] Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[CPUTY] Unhandled Rejection:', reason);
});

import { getSystemStats, purgeRAM } from './scanners/systemMonitor';
import { cleanPaths } from './scanners/cleanerEngine';
import { setupTray, destroyTray } from './trayManager';
import { getNotificationSettings, saveNotificationSettings, sendTestDesktopNotification, sendDesktopNotification, getAppIconPath, getAppIcon } from './notificationManager';
import { getOSInfo, isMac, isWindows } from './osChecker';
import { updateManager } from './updateManager';
import { cancelScans, withScanProgress } from './scanProgress';
import { runScanInWorker, stopScanWorker } from './scanWorkerHost';
import { FULL_DISK_ACCESS_SETTINGS_URL, getFullDiskAccessStatus } from './permissions';
import { getLogDirectory, initLogging } from './logger';
import type {
  AppLeftover,
  DuplicateGroup,
  InstalledApp,
  ScanKind,
  ScanResult,
  ScheduledScanResults,
  StorageFolder,
  StorageMap,
  TrashStorageResult,
} from './types';
import {
  forgetStorageItem,
  isTrashableStoragePath,
  registerStorageFolder,
  registerStorageMap,
  shownSize,
  wasShownByStorageMap,
} from './storage/storageTrash';
import { applyTrashed } from './storage/applyTrashed';
import { readStorageGrowth, readStorageMap, saveAnalysis, writeStorageMap } from './storage/storageStore';
import { getScanSchedule, startScheduledScans, stopScheduledScans, updateScanSchedule } from './schedule/scheduledScan';
import { defaultItems, totalSize } from './scanners/defaultItems';
import { getAppUsage } from './scanners/processUsage';
import { formatBytes, pathExists } from './scanners/fsUtils';
import {
  DEV_SERVER_URL,
  assertStringArray,
  forgetScannedPath,
  handleTrusted,
  hardenWindow,
  optionalAbsolutePath,
  optionalBoolean,
  optionalPositiveNumber,
  registerScanResult,
  wasReportedByScan,
} from './security';

app.setName('CPUTY');
// After setName: the log folder is named after the app.
initLogging();
if (process.platform === 'win32') {
  app.setAppUserModelId('com.cputy.app');
}

// Ensure single instance lock so multiple instances don't clash
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.setAlwaysOnTop(true);
      mainWindow.focus();
      mainWindow.setAlwaysOnTop(false);
    } else {
      createWindow();
    }
  });
}

let mainWindow: BrowserWindow | null = null;
let isQuitting = false;

function showWindow(): void {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

/** The scheduled scan: finds what can be cleaned, analyzes the disk, and tells the user. */
async function runScheduledScan(): Promise<void> {
  const scan = <T>(kind: ScanKind) => runScanInWorker<T>(kind, [], () => undefined, new AbortController().signal);
  const results: ScheduledScanResults = { system: null, developer: null, browsers: null, photos: null };
  // One at a time, to stay out of the way of whatever the user is doing.
  for (const kind of ['system', 'developer', 'browsers', 'photos'] as const) {
    results[kind] = await scan<ScanResult>(kind).then(registerScanResult, () => null);
  }
  await saveAnalysis(await scan<StorageMap>('storage'));

  mainWindow?.webContents.send('scheduled-scan', results);
  const bytes = totalSize(Object.values(results).flatMap(defaultItems));
  if (bytes > 0) {
    sendDesktopNotification({
      title: `You can free ${formatBytes(bytes, 1)}`,
      body: 'The scheduled scan is done. Nothing was removed: open CPUTY to review it.',
      onClick: showWindow,
    });
  }
}

function createWindow() {
  const iconPath = getAppIconPath();
  const appIcon = getAppIcon();
  if (isMac && app.dock && iconPath && fs.existsSync(iconPath)) {
    try {
      app.dock.setIcon(iconPath);
    } catch {
      // ignore
    }
  }

  const windowOptions: any = {
    width: 1180,
    height: 780,
    minWidth: 1000,
    minHeight: 650,
    title: isWindows ? 'CPUTY - Windows System Cleaner & Optimizer' : 'CPUTY - macOS System Cleaner & Optimizer',
    backgroundColor: '#13232C',
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
    },
  };

  const resolvedIcon = appIcon || (iconPath && fs.existsSync(iconPath) ? iconPath : undefined);
  if (resolvedIcon) {
    windowOptions.icon = resolvedIcon;
  }

  if (isMac) {
    windowOptions.titleBarStyle = 'hiddenInset';
    windowOptions.trafficLightPosition = { x: 18, y: 18 };
  }

  mainWindow = new BrowserWindow(windowOptions);
  hardenWindow(mainWindow);
  mainWindow.show();
  mainWindow.focus();

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`[CPUTY] Failed to load URL ${validatedURL}: (${errorCode}) ${errorDescription}`);
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error(`[CPUTY] Renderer process gone: reason=${details.reason}, exitCode=${details.exitCode}`);
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

  if (isDev) {
    mainWindow.loadURL(DEV_SERVER_URL).catch((err) => {
      console.error('[CPUTY] Failed to load dev URL:', err);
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html')).catch((err) => {
      console.error('[CPUTY] Failed to load production file:', err);
    });
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting && process.platform === 'darwin') {
      event.preventDefault();
      mainWindow?.hide();
      return false;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // IPC Handlers: every handler checks the sender frame and validates its arguments.
  handleTrusted('get-system-stats', () => getSystemStats());
  handleTrusted('get-os-info', () => getOSInfo());

  // Scans run in the scanner utility process and report progress to the requesting window over
  // 'scan-progress'. Arguments are validated here, before they leave the main process.
  const runScan = <T>(sender: Electron.WebContents, kind: ScanKind, args: unknown[] = []) =>
    withScanProgress(sender, kind, (report, signal) => runScanInWorker<T>(kind, args, report, signal));

  handleTrusted('scan-system-junk', async (event) => registerScanResult(await runScan<ScanResult>(event.sender, 'system')));
  handleTrusted('scan-dev-junk', async (event) => registerScanResult(await runScan<ScanResult>(event.sender, 'developer')));
  handleTrusted('scan-browsers', async (event) => registerScanResult(await runScan<ScanResult>(event.sender, 'browsers')));
  handleTrusted('scan-photos-junk', async (event) => registerScanResult(await runScan<ScanResult>(event.sender, 'photos')));
  handleTrusted('scan-installed-apps', async (event) => {
    const apps = await runScan<InstalledApp[]>(event.sender, 'apps');
    // Windows apps are removed by their own uninstaller. Their folders are partly guessed (a game's
    // can be the whole launcher), so they never become paths that may be deleted.
    return isWindows ? apps : registerScanResult(apps);
  });

  handleTrusted('scan-leftovers', async (event) => registerScanResult(await runScan<AppLeftover[]>(event.sender, 'leftovers')));
  handleTrusted('get-app-usage', () => getAppUsage());

  handleTrusted('scan-cloud-and-large', async (event, minSizeBytes: unknown) => {
    const minSize = optionalPositiveNumber(minSizeBytes, 'minSizeBytes');
    return registerScanResult(await runScan<ScanResult>(event.sender, 'cloud_large', [minSize]));
  });

  handleTrusted('scan-duplicates', async (event, targetDir: unknown) => {
    const dir = optionalAbsolutePath(targetDir, 'targetDir');
    return registerScanResult(await runScan<DuplicateGroup[]>(event.sender, 'duplicates', [dir]));
  });

  // Storage map. Its items are never registered with the cleaners' allowlist: they can only be
  // moved to the Trash through trash-storage-items, under stricter rules (storage/storageTrash.ts).
  // The last map is saved so the page opens with it at once.
  handleTrusted('scan-storage', async (event) => {
    const map = registerStorageMap(await runScan<StorageMap>(event.sender, 'storage'));
    await saveAnalysis(map);
    return map;
  });
  handleTrusted('get-saved-storage-map', async () => {
    const map = await readStorageMap();
    return map && registerStorageMap(map);
  });
  handleTrusted('get-storage-growth', () => readStorageGrowth());
  handleTrusted('list-storage-folder', async (event, folderPath: unknown) => {
    const folder = optionalAbsolutePath(folderPath, 'folderPath');
    if (!folder) throw new Error('folderPath is required');
    return registerStorageFolder(await runScan<StorageFolder>(event.sender, 'storage_folder', [folder]));
  });
  handleTrusted('trash-storage-items', async (_event, rawPaths: unknown): Promise<TrashStorageResult> => {
    const requested = assertStringArray(rawPaths, 'paths', 1000);
    const result: TrashStorageResult = { trashed: [], errors: [] };
    for (const target of requested) {
      if (!wasShownByStorageMap(target) || !isTrashableStoragePath(target)) {
        result.errors.push(`Not allowed: ${target}`);
        continue;
      }
      try {
        // A path that is already gone counts as trashed, so the map drops it.
        if (await pathExists(target)) await shell.trashItem(target);
        result.trashed.push({ path: target, size: shownSize(target) });
        forgetStorageItem(target);
      } catch (err) {
        result.errors.push(`${target}: ${(err as Error).message}`);
      }
    }
    if (result.trashed.length > 0) {
      // Keep the saved map in step, so reopening the page does not show the items again.
      const saved = await readStorageMap();
      if (saved) {
        await writeStorageMap(applyTrashed(saved, result.trashed)).catch((err) => console.warn('[CPUTY] Could not update the storage map:', err));
      }
    }
    return result;
  });

  handleTrusted('cancel-scans', (event) => cancelScans(event.sender));

  handleTrusted('clean-items', async (_event, rawPaths: unknown, rawPermanently: unknown) => {
    const requested = assertStringArray(rawPaths, 'paths');
    const permanently = optionalBoolean(rawPermanently);

    const allowed = requested.filter(wasReportedByScan);
    const rejected = requested.filter((p) => !wasReportedByScan(p));
    if (rejected.length > 0) {
      console.warn(`[CPUTY] Refused to clean ${rejected.length} path(s) not reported by a scan`);
    }

    const res = await cleanPaths(allowed, permanently);
    // Failed paths stay eligible so the user can retry them.
    res.cleanedPaths.forEach(forgetScannedPath);
    res.errors.push(...rejected.map((p) => `Skipped path not found in scan results: ${p}`));
    res.success = res.errors.length === 0;

    if (res.freedBytes + res.trashedBytes > 0) {
      const osInfo = await getOSInfo();
      sendDesktopNotification({
        title: '🧹 CPUTY Storage Cleaner',
        body: res.freedBytes > 0
          ? `Cleaned ${res.cleanedPaths.length} items from your ${osInfo.deviceType}.`
          : `Moved ${res.cleanedPaths.length} items to the ${isMac ? 'Trash' : 'Recycle Bin'}. Empty it to free their space.`,
        category: 'clean',
      });
    }
    return res;
  });

  handleTrusted('purge-ram', (_event, elevated: unknown) => purgeRAM(optionalBoolean(elevated)));

  handleTrusted('reveal-in-finder', (_event, filePath: unknown) => {
    const target = optionalAbsolutePath(filePath, 'filePath');
    if (target) shell.showItemInFolder(target);
  });

  handleTrusted('get-notification-settings', () => getNotificationSettings());
  handleTrusted('update-notification-settings', (_event, settings: unknown) => saveNotificationSettings(settings));
  handleTrusted('get-scan-schedule', () => getScanSchedule());
  handleTrusted('update-scan-schedule', (_event, changes: unknown) => updateScanSchedule(changes));
  handleTrusted('test-notification', () => sendTestDesktopNotification());

  handleTrusted('select-folder-dialog', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return result.filePaths[0];
  });

  // Auto-Updater IPC Handlers
  handleTrusted('check-for-updates', () => updateManager.checkForUpdates());
  handleTrusted('download-update', () => updateManager.startDownload());
  handleTrusted('quit-and-install-update', () => updateManager.quitAndInstall());
  handleTrusted('get-app-version', () => app.getVersion());
  handleTrusted('get-full-disk-access-status', () => getFullDiskAccessStatus());
  handleTrusted('open-logs-folder', async () => {
    await shell.openPath(getLogDirectory());
  });
  handleTrusted('open-full-disk-access-settings', async () => {
    // A fixed system URL: nothing from the renderer reaches openExternal.
    if (isMac) await shell.openExternal(FULL_DISK_ACCESS_SETTINGS_URL);
  });
  handleTrusted('open-windows-apps-settings', async () => {
    if (isWindows) await shell.openExternal('ms-settings:appsfeatures');
  });
  handleTrusted('get-update-status', () => updateManager.getStatus());

  try {
    createWindow();
    updateManager.init(() => mainWindow);

    // Check for updates in background shortly after launch
    setTimeout(() => {
      updateManager.checkForUpdates().catch((e) => {
        console.log('[CPUTY] Background update check:', e?.message || e);
      });
    }, 4000);
  } catch (err: any) {
    console.error('[CPUTY] Error creating window:', err);
  }

  try {
    setupTray(() => mainWindow);
  } catch (err: any) {
    console.error('[CPUTY] Error initializing tray:', err);
  }

  startScheduledScans(runScheduledScan);

  app.on('activate', showWindow);
});

app.on('before-quit', () => {
  isQuitting = true;
  destroyTray();
  stopScheduledScans();
  stopScanWorker();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

