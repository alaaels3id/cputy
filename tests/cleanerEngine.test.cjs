// Tests for electron/scanners/cleanerEngine.ts, with Electron's Trash replaced by a temporary folder.
const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'cputy-clean-'));
const home = path.join(root, 'home');
const fakeTrash = path.join(root, 'trash');
const realHomedir = os.homedir;
const realLoad = Module._load;
os.homedir = () => home;
Module._load = function (request, ...rest) {
  if (request !== 'electron') return realLoad.call(this, request, ...rest);
  return { shell: { trashItem: async (item) => fs.renameSync(item, path.join(fakeTrash, path.basename(item))) } };
};
const { cleanPaths } = require('../dist-electron/scanners/cleanerEngine.js');
Module._load = realLoad;

const SIZE = 256 * 1024;

function createFile(relative) {
  const file = path.join(home, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.alloc(SIZE, 1));
  return file;
}

beforeEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  fs.rmSync(fakeTrash, { recursive: true, force: true });
  fs.mkdirSync(fakeTrash, { recursive: true });
});

after(() => {
  os.homedir = realHomedir;
  fs.rmSync(root, { recursive: true, force: true });
});

test('items moved to the Trash are not counted as freed space', async () => {
  const file = createFile('Library/Caches/app/data.bin');
  const result = await cleanPaths([file]);
  assert.deepEqual(result.errors, []);
  assert.equal(result.freedBytes, 0);
  assert.ok(result.trashedBytes >= SIZE);
  assert.deepEqual(result.cleanedPaths, [file]);
  assert.equal(fs.existsSync(path.join(fakeTrash, 'data.bin')), true);
});

test('items deleted permanently count as freed space', async () => {
  const file = createFile('Library/Caches/app/data.bin');
  const result = await cleanPaths([file], true);
  assert.deepEqual(result.errors, []);
  assert.ok(result.freedBytes >= SIZE);
  assert.equal(result.trashedBytes, 0);
  assert.equal(fs.existsSync(file), false);
});

test('an item that is already gone counts as cleaned but frees nothing', async () => {
  const missing = path.join(home, 'Library/Caches/gone');
  const result = await cleanPaths([missing], true);
  assert.deepEqual(result.cleanedPaths, [missing]);
  assert.equal(result.freedBytes + result.trashedBytes, 0);
});

test('an item already in the Trash is reported instead of being moved there again', { skip: process.platform !== 'darwin' }, async () => {
  const file = createFile('.Trash/old.bin');
  const result = await cleanPaths([file]);
  assert.equal(result.success, false);
  assert.match(result.errors[0], /Already in the Trash/);
  assert.deepEqual(result.cleanedPaths, []);
  assert.equal(fs.existsSync(file), true);
});
