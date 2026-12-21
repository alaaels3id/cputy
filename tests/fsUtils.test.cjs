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
  childPath,
  measurePath,
} = require('../dist-electron/scanners/fsUtils.js');

const isPosix = process.platform !== 'win32';

let root;
before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'cputy-fsutils-'));
});
after(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

/** What the file occupies on disk, the value getPathSize reports. */
function onDisk(file) {
  const stats = fs.statSync(file);
  return process.platform === 'win32' ? stats.size : stats.blocks * 512;
}

function writeFile(relPath, bytes) {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, Buffer.alloc(bytes));
  return full;
}

describe('getPathSize', () => {
  test('returns the on-disk size of a single file', async () => {
    const file = writeFile('single/a.bin', 1234);
    assert.equal(await getPathSize(file), onDisk(file));
    assert.ok(onDisk(file) >= 1234, 'a file takes at least its length on disk');
  });

  test('sums every file in nested folders', async () => {
    const files = [writeFile('nested/a.bin', 100), writeFile('nested/sub/b.bin', 200), writeFile('nested/sub/deeper/c.bin', 300)];
    const expected = files.reduce((total, file) => total + onDisk(file), 0);
    assert.equal(await getPathSize(path.join(root, 'nested')), expected);
  });

  test('counts files deeper than 6 levels', async () => {
    const file = writeFile(path.join('deep', ...Array.from({ length: 10 }, (_, i) => `d${i}`), 'x.bin'), 500);
    assert.equal(await getPathSize(path.join(root, 'deep')), onDisk(file));
  });

  test('stops at maxDepth when one is given', async () => {
    const top = writeFile('limited/top.bin', 10);
    writeFile('limited/l1/l2/l3/below.bin', 20);
    assert.equal(await getPathSize(path.join(root, 'limited'), 1), onDisk(top));
  });

  test('counts only the written part of a sparse file', { skip: !isPosix }, async () => {
    const file = path.join(root, 'sparse/disk.img');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.alloc(4096, 1));
    fs.truncateSync(file, 100 * 1024 * 1024); // 100 MB long, almost all of it never written
    const size = await getPathSize(file);
    assert.equal(size, onDisk(file));
    assert.ok(size < 10 * 1024 * 1024, `expected well under 100 MB on disk, got ${size}`);
  });

  test('counts a file with several hard links once', { skip: !isPosix }, async () => {
    const file = writeFile('hardlinks/original.bin', 50_000);
    fs.linkSync(file, path.join(root, 'hardlinks/second-name.bin'));
    fs.mkdirSync(path.join(root, 'hardlinks/sub'));
    fs.linkSync(file, path.join(root, 'hardlinks/sub/third-name.bin'));
    assert.equal(await getPathSize(path.join(root, 'hardlinks')), onDisk(file));
  });

  test('walks a wide folder without running out of file handles', async () => {
    const files = Array.from({ length: 3000 }, (_, i) => writeFile(`wide/d${i % 30}/f${i}.bin`, 10));
    const expected = files.reduce((total, file) => total + onDisk(file), 0);
    assert.equal(await getPathSize(path.join(root, 'wide')), expected);
  });

  test('does not follow symlinks', { skip: !isPosix }, async () => {
    const outside = writeFile('outside/big.bin', 10_000);
    const own = writeFile('withlink/own.bin', 50);
    fs.symlinkSync(outside, path.join(root, 'withlink/link.bin'));
    fs.symlinkSync(path.dirname(outside), path.join(root, 'withlink/linkdir'));
    assert.equal(await getPathSize(path.join(root, 'withlink')), onDisk(own));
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

describe('childPath', () => {
  const parent = path.join(os.tmpdir(), 'Library', 'Application Support');

  test('joins a plain name onto its parent', () => {
    assert.equal(childPath(parent, 'com.example.app'), path.join(parent, 'com.example.app'));
    assert.equal(childPath(parent, 'My App'), path.join(parent, 'My App'));
  });

  test('refuses names that would leave the parent folder', () => {
    for (const name of ['', '.', '..', '../../Documents', 'a/b', '..\\..\\x', 'evil\0name']) {
      assert.equal(childPath(parent, name), null, JSON.stringify(name));
    }
  });
});

describe('measurePath', () => {
  test('skips excluded folders and everything under them', async () => {
    const keep = writeFile('measure-ex/keep.bin', 5000);
    writeFile('measure-ex/skip/inner/big.bin', 50_000);
    const result = await measurePath(path.join(root, 'measure-ex'), { exclude: new Set([path.join(root, 'measure-ex/skip')]) });
    assert.equal(result.size, onDisk(keep));
  });

  test('lists direct children largest first', async () => {
    const small = writeFile('measure-ch/small.bin', 100);
    const big = writeFile('measure-ch/folder/big.bin', 90_000);
    const result = await measurePath(path.join(root, 'measure-ch'), { withChildren: true });
    assert.deepEqual(
      result.children.map((c) => [c.name, c.size, c.isDirectory]),
      [['folder', onDisk(big), true], ['small.bin', onDisk(small), false]]
    );
  });

  test('counts folders it cannot read', { skip: !isPosix || process.getuid?.() === 0 }, async () => {
    writeFile('measure-locked/locked/secret.bin', 100);
    const locked = path.join(root, 'measure-locked/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const result = await measurePath(path.join(root, 'measure-locked'));
      assert.equal(result.unreadableDirectories, 1);
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  test('reports the bytes of each counted file and stops when a callback throws', async () => {
    const a = writeFile('measure-cb/a.bin', 1000);
    let bytes = 0;
    await measurePath(path.join(root, 'measure-cb'), { onBytes: (n) => (bytes += n) });
    assert.equal(bytes, onDisk(a));
    await assert.rejects(
      measurePath(path.join(root, 'measure-cb'), { onDirectory: () => { throw new Error('cancelled'); } }),
      /cancelled/
    );
  });
});
