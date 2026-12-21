// Tests for electron/scanners/finderTrash.ts (the parts that do not run Finder).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { isPermissionError, canRemoveDirectly, parseFinderFailures } = require('../dist-electron/scanners/finderTrash.js');

test('recognizes permission errors from fs and from the Trash', () => {
  assert.equal(isPermissionError(Object.assign(new Error('x'), { code: 'EACCES' })), true);
  assert.equal(isPermissionError(Object.assign(new Error('x'), { code: 'EPERM' })), true);
  assert.equal(isPermissionError(new Error('“WhatsApp” couldn’t be moved to the trash because you don’t have permission to access it.')), true);
  assert.equal(isPermissionError(new Error('The operation couldn’t be completed. (Cocoa error 513.)')), true);
  assert.equal(isPermissionError(Object.assign(new Error('gone'), { code: 'ENOENT' })), false);
});

test('canRemoveDirectly is false when the folder holding the item is read-only', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cputy-perm-'));
  const locked = path.join(dir, 'locked');
  fs.mkdirSync(path.join(locked, 'App.app'), { recursive: true });
  assert.equal(await canRemoveDirectly(path.join(locked, 'App.app')), true);
  fs.chmodSync(locked, 0o555);
  try {
    assert.equal(await canRemoveDirectly(path.join(locked, 'App.app')), false);
  } finally {
    fs.chmodSync(locked, 0o755);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('parseFinderFailures reads one path and reason per line', () => {
  const failures = parseFinderFailures('/Applications/A.app\tNot allowed\n/x/y\tSomething else\n');
  assert.deepEqual([...failures], [['/Applications/A.app', 'Not allowed'], ['/x/y', 'Something else']]);
  assert.equal(parseFinderFailures('').size, 0);
});
