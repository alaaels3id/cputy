/**
 * The parts of the unsigned macOS self-update that do not need Electron, so tests can load them
 * without the Electron binary (CI skips downloading it). See macSelfUpdate.ts for the flow.
 */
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
