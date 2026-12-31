// Tests for scripts/adhoc-sign-mac.js: which builds get the ad-hoc signature, and that it is complete.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const afterPack = require('../scripts/adhoc-sign-mac.js');

test('signs macOS apps only, and not the halves of a universal build', () => {
  assert.equal(afterPack.shouldSign({ electronPlatformName: 'darwin', appOutDir: '/out/mac-arm64' }), true);
  assert.equal(afterPack.shouldSign({ electronPlatformName: 'darwin', appOutDir: '/out/mac-universal-arm64-temp' }), false);
  assert.equal(afterPack.shouldSign({ electronPlatformName: 'win32', appOutDir: '/out/win-unpacked' }), false);
});

test('the signature covers the resources and carries the bundle ID', { skip: process.platform !== 'darwin' }, async (t) => {
  const appOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cputy-sign-'));
  t.after(() => fs.rmSync(appOutDir, { recursive: true, force: true }));
  const contents = path.join(appOutDir, 'Sample.app', 'Contents');
  fs.mkdirSync(path.join(contents, 'MacOS'), { recursive: true });
  fs.mkdirSync(path.join(contents, 'Resources'));
  fs.copyFileSync('/usr/bin/true', path.join(contents, 'MacOS', 'Sample'));
  fs.writeFileSync(path.join(contents, 'Resources', 'app.txt'), 'original');
  fs.writeFileSync(path.join(contents, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Sample</string>
<key>CFBundleIdentifier</key><string>com.cputy.sample</string>
<key>CFBundlePackageType</key><string>APPL</string>
</dict></plist>`);

  await afterPack({ electronPlatformName: 'darwin', appOutDir, packager: { appInfo: { productFilename: 'Sample' } } });

  const app = path.join(appOutDir, 'Sample.app');
  assert.match(spawnSync('codesign', ['-dvv', app], { encoding: 'utf8' }).stderr, /^Identifier=com\.cputy\.sample$/m);
  fs.writeFileSync(path.join(contents, 'Resources', 'app.txt'), 'changed');
  assert.notEqual(spawnSync('codesign', ['--verify', '--strict', app]).status, 0);
});
