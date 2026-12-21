/**
 * Updates for macOS builds that are not signed with a Developer ID certificate.
 *
 * Squirrel.Mac (what electron-updater uses on macOS) refuses to install an update unless the running
 * app and the update are both signed by the same Developer ID, so on an unsigned build "Download &
 * Install" downloaded the update and then failed with "Code signature ... did not pass validation".
 * For those builds CPUTY installs the update itself:
 *
 *   1. download the update's .zip from the GitHub release, and check it against the SHA-512 in
 *      latest-mac.yml (which electron-updater already read when it found the update);
 *   2. unpack it, and check that it holds this app (same bundle ID) at the expected version;
 *   3. once CPUTY has quit, a small shell script moves the old app aside, moves the new one in its
 *      place (putting the old one back if that fails), and opens it.
 *
 * Signed builds keep using Squirrel.Mac.
 */
import { app, net } from 'electron';
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface UpdateFile {
  url: string;
  sha512: string;
  size?: number;
}

/** The .app bundle the running executable belongs to, e.g. /Applications/CPUTY.app. */
export function currentAppBundle(executablePath = process.execPath): string | null {
  const marker = '.app/Contents/MacOS/';
  const index = executablePath.indexOf(marker);
  return index === -1 ? null : executablePath.slice(0, index + '.app'.length);
}

/** Whether codesign's description of an app shows a Developer ID signature (Squirrel.Mac needs one). */
export function isDeveloperIdSigned(codesignOutput: string): boolean {
  return /^Authority=Developer ID Application:/m.test(codesignOutput) && !/^Signature=adhoc$/m.test(codesignOutput);
}

let signedCache: boolean | null = null;

/** Whether this build must update itself instead of through Squirrel.Mac. */
export async function needsSelfUpdate(): Promise<boolean> {
  if (process.platform !== 'darwin' || !app.isPackaged) return false;
  if (signedCache === null) {
    const bundle = currentAppBundle();
    if (!bundle) return false;
    try {
      // codesign writes its description to stderr.
      const { stderr } = await execFileAsync('/usr/bin/codesign', ['-dvv', bundle]);
      signedCache = isDeveloperIdSigned(stderr);
    } catch (err) {
      const stderr = (err as { stderr?: string }).stderr ?? '';
      signedCache = isDeveloperIdSigned(stderr);
    }
  }
  return !signedCache;
}

/**
 * Picks the .zip for this Mac's architecture from the files latest-mac.yml lists. electron-builder
 * names them CPUTY-1.6.0-arm64-mac.zip (Apple Silicon) and CPUTY-1.6.0-mac.zip (Intel).
 */
export function pickMacZip(files: UpdateFile[], arch: string = process.arch): UpdateFile | null {
  const zips = files.filter((file) => file.url.endsWith('.zip'));
  const isArm = (file: UpdateFile) => /arm64/.test(file.url);
  if (arch === 'arm64') return zips.find(isArm) ?? null;
  return zips.find((file) => !isArm(file) && !/universal/.test(file.url)) ?? zips.find((file) => /universal/.test(file.url)) ?? null;
}

/**
 * Reads the files list of an electron-builder latest-mac.yml: the entries under `files:`, each with
 * url, sha512 and size. Only that list is read, so a small reader is enough.
 */
export function parseUpdateFiles(yml: string): UpdateFile[] {
  const files: UpdateFile[] = [];
  let inFiles = false;
  let current: Partial<UpdateFile> | null = null;
  const flush = () => {
    if (current?.url && current.sha512) files.push(current as UpdateFile);
    current = null;
  };
  for (const raw of yml.split(/\r?\n/)) {
    if (/^\S/.test(raw)) {
      flush();
      inFiles = /^files:\s*$/.test(raw);
      continue;
    }
    if (!inFiles) continue;
    const match = /^\s*(-\s+)?(url|sha512|size):\s*(.*?)\s*$/.exec(raw);
    if (!match) continue;
    if (match[1]) flush();
    current ??= {};
    const value = match[3].replace(/^['"]|['"]$/g, '');
    if (match[2] === 'size') current.size = Number(value);
    else current[match[2] as 'url' | 'sha512'] = value;
  }
  flush();
  return files;
}

export async function fetchUpdateFiles(ymlUrl: string): Promise<UpdateFile[]> {
  const response = await net.fetch(ymlUrl, { redirect: 'follow' });
  if (!response.ok) throw new Error(`Could not read the update's file list: HTTP ${response.status}`);
  return parseUpdateFiles(await response.text());
}

export async function downloadVerified(
  url: string,
  expectedSha512: string,
  destination: string,
  onProgress: (transferred: number, total: number, bytesPerSecond: number) => void
): Promise<void> {
  const response = await net.fetch(url, { redirect: 'follow' });
  if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);
  const total = Number(response.headers.get('content-length')) || 0;

  const hash = createHash('sha512');
  const out = fs.createWriteStream(destination);
  const started = Date.now();
  let transferred = 0;
  try {
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hash.update(value);
      transferred += value.length;
      if (!out.write(value)) await new Promise<void>((resolve) => out.once('drain', () => resolve()));
      const seconds = Math.max(0.001, (Date.now() - started) / 1000);
      onProgress(transferred, total, Math.round(transferred / seconds));
    }
  } finally {
    await new Promise<void>((resolve, reject) => out.end((err?: Error | null) => (err ? reject(err) : resolve())));
  }

  const actual = hash.digest('base64');
  if (actual !== expectedSha512) {
    await fs.promises.rm(destination, { force: true });
    throw new Error('The downloaded update does not match its checksum, so it was not installed.');
  }
}

async function readPlistValue(plistPath: string, key: string): Promise<string> {
  const { stdout } = await execFileAsync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, plistPath]);
  return stdout.trim();
}

/** Unpacks the update and checks it is this app at the expected version. Returns the new .app. */
export async function unpackUpdate(zipPath: string, expectedVersion: string, expectedBundleId: string): Promise<string> {
  const staging = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'cputy-update-'));
  await execFileAsync('/usr/bin/ditto', ['-x', '-k', zipPath, staging]);
  const apps = (await fs.promises.readdir(staging)).filter((name) => name.endsWith('.app'));
  if (apps.length !== 1) throw new Error('The update does not contain exactly one app.');
  const newApp = path.join(staging, apps[0]);
  const plist = path.join(newApp, 'Contents', 'Info.plist');
  const [bundleId, version] = await Promise.all([
    readPlistValue(plist, 'CFBundleIdentifier'),
    readPlistValue(plist, 'CFBundleShortVersionString'),
  ]);
  if (bundleId !== expectedBundleId) throw new Error(`The update is a different app (${bundleId}).`);
  if (version !== expectedVersion) throw new Error(`The update is version ${version}, not ${expectedVersion}.`);
  return newApp;
}

/**
 * The script that swaps the apps once CPUTY has exited. It waits for the process to end, moves
 * the old app aside, moves the new one in, restores the old one if that fails, and opens the result.
 * Arguments: $1 pid, $2 installed app, $3 new app, $4 backup path.
 */
export const SWAP_SCRIPT = `
while kill -0 "$1" 2>/dev/null; do sleep 0.2; done
if mv "$2" "$4"; then
  if mv "$3" "$2"; then
    rm -rf "$4"
  else
    mv "$4" "$2"
  fi
fi
open "$2"
`;

/** Starts the swap script, detached so it outlives CPUTY. The caller then quits the app. */
export async function scheduleSwap(newApp: string, installedApp: string): Promise<void> {
  // Fail now, while the app is still open to say so, rather than in the script after it has quit.
  await fs.promises.access(path.dirname(installedApp), fs.constants.W_OK).catch(() => {
    throw new Error(`CPUTY cannot write to ${path.dirname(installedApp)}. Download the update from GitHub instead.`);
  });
  const backup = `${installedApp}.old-${Date.now()}`;
  const child = spawn('/bin/sh', ['-c', SWAP_SCRIPT, 'cputy-update', String(process.pid), installedApp, newApp, backup], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}
