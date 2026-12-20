import { app, BrowserWindow, IpcMainInvokeEvent, ipcMain, shell } from 'electron';
import * as path from 'path';

export const DEV_SERVER_URL = 'http://localhost:5173';

const isDev = () => !app.isPackaged && process.env.NODE_ENV !== 'production';

function rendererIndexPath(): string {
  return path.join(__dirname, '../dist/index.html');
}

/**
 * True only for URLs that belong to our own renderer bundle.
 */
export function isAppUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (isDev() && url.origin === DEV_SERVER_URL) return true;
    if (url.protocol === 'file:') {
      const filePath = path.normalize(decodeURIComponent(url.pathname));
      return path.normalize(rendererIndexPath()) === filePath;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * External links may only be opened in the user's default browser, and only over https.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    return new URL(rawUrl).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Blocks new windows and off-app navigation; https links go to the system browser instead.
 */
export function hardenWindow(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch((err) => console.error('[CPUTY] openExternal failed:', err));
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url).catch((err) => console.error('[CPUTY] openExternal failed:', err));
      }
    }
  });

  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
}

/**
 * Registers an IPC handler that rejects calls coming from any frame other than our own renderer.
 */
export function handleTrusted<Args extends unknown[], R>(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: Args) => R | Promise<R>
): void {
  ipcMain.handle(channel, (event, ...args) => {
    const senderUrl = event.senderFrame?.url ?? '';
    if (!isAppUrl(senderUrl)) {
      console.warn(`[CPUTY] Rejected IPC "${channel}" from untrusted sender: ${senderUrl}`);
      throw new Error('Untrusted IPC sender');
    }
    return handler(event, ...(args as Args));
  });
}

// ---------------------------------------------------------------------------
// Deletion allowlist: the main process only deletes paths that it reported
// itself in a scan result, never arbitrary paths supplied by the renderer.
// ---------------------------------------------------------------------------

const PATH_KEYS = new Set(['path', 'appPath']);
const scannedPaths = new Set<string>();

function normalizeForCompare(p: string): string {
  const resolved = path.resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function collectPaths(value: unknown, depth = 0): void {
  if (depth > 8 || value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const entry of value) collectPaths(entry, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  // A group's own path (e.g. ~/Library/Logs) is never deletable: only the entries listed under it are.
  const isGroup = Array.isArray(record.subItems) && record.subItems.length > 0;
  for (const [key, child] of Object.entries(record)) {
    if (PATH_KEYS.has(key) && !isGroup && typeof child === 'string' && path.isAbsolute(child)) {
      scannedPaths.add(normalizeForCompare(child));
    } else if (typeof child === 'object') {
      collectPaths(child, depth + 1);
    }
  }
}

/**
 * Records every path found in a scan result as eligible for cleaning, then returns the result unchanged.
 */
export function registerScanResult<T>(result: T): T {
  collectPaths(result);
  return result;
}

export function wasReportedByScan(targetPath: string): boolean {
  return scannedPaths.has(normalizeForCompare(targetPath));
}

export function forgetScannedPath(targetPath: string): void {
  scannedPaths.delete(normalizeForCompare(targetPath));
}

// ---------------------------------------------------------------------------
// Input validation helpers for IPC arguments.
// ---------------------------------------------------------------------------

export function assertStringArray(value: unknown, name: string, maxLength = 100_000): string[] {
  if (!Array.isArray(value) || value.length > maxLength || !value.every((v) => typeof v === 'string' && v.length > 0)) {
    throw new Error(`Invalid argument: ${name}`);
  }
  return value as string[];
}

export function optionalBoolean(value: unknown): boolean {
  return value === true;
}

export function optionalAbsolutePath(value: unknown, name: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || !path.isAbsolute(value)) {
    throw new Error(`Invalid argument: ${name}`);
  }
  return value;
}

export function optionalPositiveNumber(value: unknown, name: string): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid argument: ${name}`);
  }
  return value;
}
