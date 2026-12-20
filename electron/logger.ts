/**
 * Writes the main process's console output (and the scanner process's) to a log file, so a user
 * can send it along with a bug report. The file is main.log in the OS logs folder:
 * ~/Library/Logs/CPUTY on macOS, %APPDATA%\CPUTY\logs on Windows. It is capped at MAX_BYTES, and
 * the previous file is kept as main.old.log.
 */
import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { format } from 'util';

const MAX_BYTES = 5 * 1024 * 1024;
const LEVELS = ['log', 'info', 'warn', 'error'] as const;
type Level = (typeof LEVELS)[number];

let logFile: string | null = null;
let bytesWritten = 0;

export function getLogDirectory(): string {
  return app.getPath('logs');
}

function rotateIfNeeded(): void {
  if (!logFile || bytesWritten < MAX_BYTES) return;
  try {
    fs.renameSync(logFile, logFile.replace(/\.log$/, '.old.log'));
  } catch {
    // Keep appending to the same file if it cannot be moved.
  }
  bytesWritten = 0;
}

/** Appends one line. Never throws: logging must not break the app. */
export function writeLogLine(level: Level | string, message: string): void {
  if (!logFile) return;
  rotateIfNeeded();
  const line = `${new Date().toISOString()} [${level}] ${message}\n`;
  try {
    fs.appendFileSync(logFile, line);
    bytesWritten += Buffer.byteLength(line);
  } catch {
    // Disk full or folder removed: drop the line.
  }
}

/** Starts the log file and mirrors console output into it. Call once, as early as possible. */
export function initLogging(): void {
  if (logFile) return;
  try {
    const dir = getLogDirectory();
    fs.mkdirSync(dir, { recursive: true });
    logFile = path.join(dir, 'main.log');
    bytesWritten = fs.existsSync(logFile) ? fs.statSync(logFile).size : 0;
  } catch {
    logFile = null;
    return;
  }

  for (const level of LEVELS) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      original(...args);
      writeLogLine(level, format(...args));
    };
  }

  writeLogLine('info', `CPUTY ${app.getVersion()} started on ${process.platform} ${process.arch}, Electron ${process.versions.electron}`);
}
