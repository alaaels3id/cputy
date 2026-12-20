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
import { scanSystemJunk } from './scanners/systemJunkScanner';
import { scanDevJunk } from './scanners/devJunkScanner';
import { scanBrowsers } from './scanners/browserScanner';
import { scanPhotosJunk } from './scanners/photosScanner';
import { scanCloudAndLarge } from './scanners/cloudAndLargeScanner';
import { scanDuplicates } from './scanners/duplicateScanner';
import { scanInstalledApps } from './scanners/uninstallerScanner';
import { cleanPaths } from './scanners/cleanerEngine';
import { setupTray, destroyTray } from './trayManager';
import { getNotificationSettings, saveNotificationSettings, sendTestDesktopNotification, sendDesktopNotification, getAppIconPath, getAppIcon } from './notificationManager';
import { getOSInfo, isMac, isWindows } from './osChecker';
import { updateManager } from './updateManager';
import { cancelScans, withScanProgress } from './scanProgress';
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

  // Scans report progress to the requesting window over 'scan-progress'.
  handleTrusted('scan-system-junk', async (event) =>
    registerScanResult(await withScanProgress(event.sender, 'system', (report) => scanSystemJunk(report)))
  );
  handleTrusted('scan-dev-junk', async (event) =>
    registerScanResult(await withScanProgress(event.sender, 'developer', (report) => scanDevJunk(report)))
  );
  handleTrusted('scan-browsers', async (event) =>
    registerScanResult(await withScanProgress(event.sender, 'browsers', (report) => scanBrowsers(report)))
  );
  handleTrusted('scan-photos-junk', async (event) =>
    registerScanResult(await withScanProgress(event.sender, 'photos', (report) => scanPhotosJunk(report)))
  );
  handleTrusted('scan-installed-apps', async (event) =>
    registerScanResult(await withScanProgress(event.sender, 'apps', (report) => scanInstalledApps(report)))
  );

  handleTrusted('scan-cloud-and-large', async (event, minSizeBytes: unknown) => {
    const minSize = optionalPositiveNumber(minSizeBytes, 'minSizeBytes');
    return registerScanResult(
      await withScanProgress(event.sender, 'cloud_large', (report) => scanCloudAndLarge(minSize, report))
    );
  });

  handleTrusted('scan-duplicates', async (event, targetDir: unknown) => {
    const dir = optionalAbsolutePath(targetDir, 'targetDir');
    return registerScanResult(await withScanProgress(event.sender, 'duplicates', (report) => scanDuplicates(dir, report)));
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

    if (allowed.length > 0 && res.freedBytes > 0) {
      const osInfo = await getOSInfo();
      sendDesktopNotification({
        title: '🧹 CPUTY Storage Cleaner',
        body: `Successfully cleaned ${allowed.length} items from your ${osInfo.deviceType}.`,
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

  app.on('activate', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  destroyTray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

