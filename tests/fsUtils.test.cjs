// Tests for electron/scanners/fsUtils.ts, run against the compiled output (npm test builds it first).
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  getPathSize,
  pathExists,
  formatBytes,
  isStrictlyInside,
  isPathSafe,
} = require('../dist-electron/scanners/fsUtils.js');

const isPosix = process.platform !== 'win32';

let root;
before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'cputy-fsutils-'));
});
after(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

function writeFile(relPath, bytes) {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, Buffer.alloc(bytes));
  return full;
}

describe('getPathSize', () => {
  test('returns the size of a single file', async () => {
    const file = writeFile('single/a.bin', 1234);
    assert.equal(await getPathSize(file), 1234);
  });

  test('sums every file in nested folders', async () => {
    writeFile('nested/a.bin', 100);
    writeFile('nested/sub/b.bin', 200);
    writeFile('nested/sub/deeper/c.bin', 300);
    assert.equal(await getPathSize(path.join(root, 'nested')), 600);
  });

  test('counts files deeper than 6 levels', async () => {
    writeFile(path.join('deep', ...Array.from({ length: 10 }, (_, i) => `d${i}`), 'x.bin'), 500);
    assert.equal(await getPathSize(path.join(root, 'deep')), 500);
  });

  test('stops at maxDepth when one is given', async () => {
    writeFile('limited/top.bin', 10);
    writeFile('limited/l1/l2/l3/below.bin', 20);
    assert.equal(await getPathSize(path.join(root, 'limited'), 1), 10);
  });

  test('does not follow symlinks', { skip: !isPosix }, async () => {
    const outside = writeFile('outside/big.bin', 10_000);
    writeFile('withlink/own.bin', 50);
    fs.symlinkSync(outside, path.join(root, 'withlink/link.bin'));
    fs.symlinkSync(path.dirname(outside), path.join(root, 'withlink/linkdir'));
    assert.equal(await getPathSize(path.join(root, 'withlink')), 50);
  });

  test('returns 0 for a path that does not exist', async () => {
    assert.equal(await getPathSize(path.join(root, 'missing')), 0);
  });
});

describe('pathExists', () => {
  test('is true for an existing file and false otherwise', async () => {
    const file = writeFile('exists/a.txt', 1);
    assert.equal(await pathExists(file), true);
    assert.equal(await pathExists(path.join(root, 'exists/nope.txt')), false);
  });
});

describe('formatBytes', () => {
  test('formats common sizes', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(1023), '1023 B');
    assert.equal(formatBytes(1536), '1.5 KB');
    assert.equal(formatBytes(5 * 1024 ** 3), '5 GB');
  });
});

describe('isStrictlyInside', () => {
  test('is true only for paths below the parent', () => {
    assert.equal(isStrictlyInside('/a/b/c', '/a/b'), true);
    assert.equal(isStrictlyInside('/a/b', '/a/b'), false, 'the parent itself is not inside');
    assert.equal(isStrictlyInside('/a/bc', '/a/b'), false, 'a sibling with the same prefix is not inside');
    assert.equal(isStrictlyInside('/a/b/c', '/a/b/'), true, 'a trailing separator on the parent is fine');
  });
});

describe('isPathSafe', { skip: !isPosix && 'macOS/Linux paths' }, () => {
  let home;
  let realHome;
  before(() => {
    // os.homedir() reads $HOME on macOS and Linux, so a temp folder stands in for the user's home.
    realHome = process.env.HOME;
    home = path.join(root, 'home', 'user');
    fs.mkdirSync(home, { recursive: true });
    process.env.HOME = home;
  });
  after(() => {
    process.env.HOME = realHome;
  });

  test('refuses the home folder and its protected folders themselves', () => {
    for (const p of ['', 'Documents', 'Downloads', 'Desktop', 'Library', 'Library/Caches', 'Library/Application Support']) {
      assert.equal(isPathSafe(path.join(home, p)), false, p || '~');
    }
  });

  test('allows entries inside the home folder', () => {
    assert.equal(isPathSafe(path.join(home, 'Library/Caches/com.example.app')), true);
    assert.equal(isPathSafe(path.join(home, 'Downloads/installer.dmg')), true);
    assert.equal(isPathSafe(path.join(home, '.npm/_cacache')), true);
  });

  test('refuses a sibling folder that only shares the home prefix', () => {
    assert.equal(isPathSafe(home + 'x/file'), false);
  });

  test('refuses system roots and anything inside core OS folders', () => {
    for (const p of ['/', '/System', '/System/Library/CoreServices', '/usr/local/bin/tool', '/bin/sh', '/etc/hosts', '/Applications', '/Library', '/Users']) {
      assert.equal(isPathSafe(p), false, p);
    }
  });

  test('allows app bundles, system caches, and temp files', () => {
    assert.equal(isPathSafe('/Applications/Example.app'), true);
    assert.equal(isPathSafe('/Library/Caches/com.example'), true);
    assert.equal(isPathSafe('/tmp/leftover'), true);
  });

  test('resolves .. before checking', () => {
    assert.equal(isPathSafe(path.join(home, 'Library/Caches/../../Documents')), false);
    assert.equal(isPathSafe('/Applications/../System/x'), false);
  });
});
