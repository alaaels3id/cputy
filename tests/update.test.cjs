// Tests for electron/update/releaseNotes.ts and selfUpdateCore.ts (neither needs Electron).
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { releaseNotesToText } = require('../dist-electron/update/releaseNotes.js');
const { isDeveloperIdSigned, pickMacZip, currentAppBundle, parseUpdateFiles, SWAP_SCRIPT } = require('../dist-electron/update/selfUpdateCore.js');

describe('releaseNotesToText', () => {
  test('turns GitHub HTML into lines with bullets', () => {
    const html = "<h2>What's New in v1.6.0</h2>\n<h3>Added</h3>\n<ul>\n<li><strong>Storage Map</strong>: a new page &amp; more.</li>\n<li>Logs</li>\n</ul>";
    assert.equal(releaseNotesToText(html), "What's New in v1.6.0\nAdded\n• Storage Map: a new page & more.\n• Logs");
  });

  test('turns Markdown into the same shape', () => {
    const md = "## What's New\n\n### Fixed\n- **Tray** keeps a `fixed` width";
    assert.equal(releaseNotesToText(md), "What's New\nFixed\n• Tray keeps a fixed width");
  });

  test('handles missing notes', () => {
    assert.equal(releaseNotesToText(null), undefined);
    assert.equal(releaseNotesToText('   '), undefined);
  });
});

describe('isDeveloperIdSigned', () => {
  test('accepts a Developer ID signature only', () => {
    assert.equal(isDeveloperIdSigned('Signature size=9000\nAuthority=Developer ID Application: Someone (TEAM123)\nTeamIdentifier=TEAM123'), true);
    assert.equal(isDeveloperIdSigned('Signature=adhoc\nTeamIdentifier=not set'), false);
    assert.equal(isDeveloperIdSigned('Authority=Apple Development: someone@example.com (ABC)'), false);
    assert.equal(isDeveloperIdSigned('code object is not signed at all'), false);
  });
});

describe('pickMacZip', () => {
  const files = [
    { url: 'CPUTY-1.6.0-arm64-mac.zip', sha512: 'a' },
    { url: 'CPUTY-1.6.0-arm64.dmg', sha512: 'b' },
    { url: 'CPUTY-1.6.0-mac.zip', sha512: 'c' },
  ];
  test('picks the zip for the architecture', () => {
    assert.equal(pickMacZip(files, 'arm64').sha512, 'a');
    assert.equal(pickMacZip(files, 'x64').sha512, 'c');
  });
  test('returns null when there is no zip for it', () => {
    assert.equal(pickMacZip(files.slice(0, 2), 'x64'), null);
  });
});

test('parseUpdateFiles reads the files list of latest-mac.yml', () => {
  const yml = [
    'version: 1.6.0',
    'files:',
    '  - url: CPUTY-1.6.0-arm64-mac.zip',
    '    sha512: AAA==',
    '    size: 122116909',
    "  - url: 'CPUTY-1.6.0-arm64.dmg'",
    '    sha512: BBB==',
    '    size: 123626538',
    'path: CPUTY-1.6.0-arm64-mac.zip',
    'sha512: AAA==',
  ].join('\n');
  assert.deepEqual(parseUpdateFiles(yml), [
    { url: 'CPUTY-1.6.0-arm64-mac.zip', sha512: 'AAA==', size: 122116909 },
    { url: 'CPUTY-1.6.0-arm64.dmg', sha512: 'BBB==', size: 123626538 },
  ]);
});

test('currentAppBundle finds the .app of the executable', () => {
  assert.equal(currentAppBundle('/Applications/CPUTY.app/Contents/MacOS/CPUTY'), '/Applications/CPUTY.app');
  assert.equal(currentAppBundle('/usr/local/bin/node'), null);
});

describe('swap script', { skip: process.platform === 'win32' }, () => {
  function setup() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cputy-swap-'));
    const bin = path.join(dir, 'bin');
    fs.mkdirSync(bin);
    // A fake `open` that records what it was asked to open instead of launching it.
    fs.writeFileSync(path.join(bin, 'open'), `#!/bin/sh\necho "$1" > "${dir}/opened"\n`, { mode: 0o755 });
    const installed = path.join(dir, 'Apps', 'CPUTY.app');
    const staged = path.join(dir, 'stage', 'CPUTY.app');
    fs.mkdirSync(installed, { recursive: true });
    fs.writeFileSync(path.join(installed, 'version'), 'old');
    fs.mkdirSync(staged, { recursive: true });
    fs.writeFileSync(path.join(staged, 'version'), 'new');
    const run = (stagedPath) =>
      execFileSync('/bin/sh', ['-c', SWAP_SCRIPT, 'x', '999999', installed, stagedPath, `${installed}.old`], {
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
      });
    return { dir, installed, staged, run };
  }

  test('puts the new app in place, removes the old one, and opens it', () => {
    const { dir, installed, staged, run } = setup();
    run(staged);
    assert.equal(fs.readFileSync(path.join(installed, 'version'), 'utf8'), 'new');
    assert.equal(fs.existsSync(`${installed}.old`), false);
    assert.equal(fs.readFileSync(path.join(dir, 'opened'), 'utf8').trim(), installed);
  });

  test('keeps the old app when the new one cannot be moved in', () => {
    const { installed, dir, run } = setup();
    run(path.join(dir, 'missing', 'CPUTY.app'));
    assert.equal(fs.readFileSync(path.join(installed, 'version'), 'utf8'), 'old');
    assert.equal(fs.existsSync(`${installed}.old`), false);
  });
});
