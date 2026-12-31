// electron-builder afterPack hook: gives every macOS build a complete ad-hoc signature.
//
// Without a certificate, electron-builder skips signing and leaves the signature that the linker put on
// Electron's own executable. It is identified as "Electron" and does not cover the app's resources, so
// `codesign --verify` rejects the bundle, and macOS has no valid identity to attach permissions such as
// Full Disk Access to. A Developer ID certificate, when there is one, replaces this signature afterwards.
const path = require('path');
const { execFileSync } = require('child_process');

/** Universal builds are merged from two temporary apps, which must stay unsigned until the merge. */
function shouldSign({ electronPlatformName, appOutDir }) {
  return electronPlatformName === 'darwin' && !appOutDir.endsWith('-temp');
}

async function afterPack(context) {
  if (!shouldSign(context)) return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'pipe' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', appPath], { stdio: 'pipe' });
  console.log(`[adhoc-sign-mac] signed and verified ${path.basename(appPath)}`);
}

module.exports = afterPack;
module.exports.default = afterPack;
module.exports.shouldSign = shouldSign;
