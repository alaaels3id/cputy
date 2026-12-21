/**
 * Moving items to the Trash through Finder, for items CPUTY cannot remove with the user's own
 * permissions: apps installed by the App Store or by installer packages belong to root, and macOS
 * protects sandboxed apps' folders in ~/Library/Containers. Finder handles both the way it does
 * when the user deletes them by hand: macOS asks for an administrator's password in its own dialog
 * (CPUTY never sees it), and the items go to the Trash, where they can be put back.
 *
 * The first time, macOS also asks whether CPUTY may control Finder.
 */
import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

/** Paths are passed as arguments, never put into the script's text. */
const FINDER_TRASH_SCRIPT = `
on run argv
  set failures to {}
  repeat with itemPath in argv
    try
      tell application "Finder" to delete (POSIX file (itemPath as text) as alias)
    on error errorMessage number errorNumber
      if errorNumber is -128 then error "cancelled" number -128
      set end of failures to (itemPath as text) & tab & errorMessage
    end try
  end repeat
  set AppleScript's text item delimiters to linefeed
  return failures as text
end run
`;

/** Errors that mean "you may not remove this", as opposed to a missing file or a bug. */
export function isPermissionError(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'EACCES' || code === 'EPERM') return true;
  const message = String((err as { message?: string } | null)?.message ?? err);
  return /permission|not permitted|Cocoa error 513|\(513\)/i.test(message);
}

/**
 * Whether the user can delete this item outright: it and its folder are writable. A permanent
 * delete is not started otherwise, so an app is never left half deleted.
 */
export async function canRemoveDirectly(targetPath: string): Promise<boolean> {
  try {
    await fs.promises.access(path.dirname(targetPath), fs.constants.W_OK);
    const stats = await fs.promises.lstat(targetPath);
    if (stats.isDirectory()) await fs.promises.access(targetPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** Parses the script's output: one "path<TAB>message" line per item Finder could not move. */
export function parseFinderFailures(output: string): Map<string, string> {
  const failures = new Map<string, string>();
  for (const line of output.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab > 0) failures.set(line.slice(0, tab), line.slice(tab + 1).trim());
  }
  return failures;
}

export interface FinderTrashResult {
  /** Items Finder moved to the Trash. */
  moved: string[];
  /** Items it did not move, with the reason. */
  failed: Array<{ path: string; reason: string }>;
}

export function trashWithFinder(paths: string[]): Promise<FinderTrashResult> {
  if (paths.length === 0) return Promise.resolve({ moved: [], failed: [] });
  return new Promise((resolve) => {
    // No timeout: Finder waits while the user types the password.
    execFile('/usr/bin/osascript', ['-e', FINDER_TRASH_SCRIPT, ...paths], (err, stdout, stderr) => {
      if (err) {
        const cancelled = /-128|cancel/i.test(`${stderr} ${err.message}`);
        const reason = cancelled ? 'Cancelled: macOS asked for an administrator password' : (stderr || err.message).trim();
        resolve({ moved: [], failed: paths.map((p) => ({ path: p, reason })) });
        return;
      }
      const failures = parseFinderFailures(stdout);
      resolve({
        moved: paths.filter((p) => !failures.has(p)),
        failed: [...failures].map(([p, reason]) => ({ path: p, reason })),
      });
    });
  });
}
