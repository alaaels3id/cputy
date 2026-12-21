// Tests for electron/storage/storageTrash.ts and applyTrashed.ts.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const {
  isTrashableStoragePath,
  trashableRoots,
  registerStorageMap,
  registerStorageFolder,
  wasShownByStorageMap,
  shownSize,
  forgetStorageItem,
} = require('../dist-electron/storage/storageTrash.js');
const { applyTrashed } = require('../dist-electron/storage/applyTrashed.js');

const home = os.homedir();
const GB = 1e9;
const isMac = process.platform === 'darwin';

describe('isTrashableStoragePath', () => {
  test('allows items inside the home folder', () => {
    assert.equal(isTrashableStoragePath(path.join(home, 'work', 'old-project')), true);
    assert.equal(isTrashableStoragePath(path.join(home, 'Library', 'Application Support', 'SomeApp')), true);
  });

  test('refuses the home folder and the folders it protects', () => {
    for (const p of [home, path.join(home, 'Library'), path.join(home, 'Documents'), path.join(home, 'Library', 'Caches')]) {
      assert.equal(isTrashableStoragePath(p), false, p);
    }
  });

  test('allows apps on macOS but nothing in system folders', { skip: !isMac }, () => {
    const roots = trashableRoots('darwin', home);
    assert.equal(isTrashableStoragePath('/Applications/Big.app', roots), true);
    for (const p of ['/Applications', '/Users/Shared/movie.mov', '/Library/Developer/CommandLineTools', '/private/var/vm/sleepimage', '/opt/homebrew/Cellar', '/System/Volumes/Data/System', '/usr/local/lib']) {
      assert.equal(isTrashableStoragePath(p, roots), false, p);
    }
  });

  test('refuses relative paths and paths that climb out with ..', () => {
    assert.equal(isTrashableStoragePath('work/old-project'), false);
    assert.equal(isTrashableStoragePath(path.join(home, 'work', '..', '..')), false);
  });
});

describe('the shown-items registry', () => {
  test('marks trashable items and remembers only those', () => {
    const inside = path.join(home, 'cputy-test-item');
    const map = {
      categories: [
        { id: 'personal', size: 5, measurement: 'walked', paths: [home], topItems: [{ name: 'a', path: inside, size: 5, isDirectory: true }] },
        { id: 'system_data', size: 9, measurement: 'walked', paths: ['/private/var'], topItems: [{ name: 'db', path: '/private/var/db', size: 9, isDirectory: true }] },
      ],
    };
    registerStorageMap(map);
    assert.equal(map.categories[0].topItems[0].trashable, true);
    assert.equal(map.categories[1].topItems[0].trashable, false);
    assert.equal(wasShownByStorageMap(inside), true);
    assert.equal(shownSize(inside), 5);
    assert.equal(wasShownByStorageMap('/private/var/db'), false);
    forgetStorageItem(inside);
    assert.equal(wasShownByStorageMap(inside), false);
  });

  test('a path the map never showed is not allowed', () => {
    registerStorageFolder({ path: home, size: 1, unreadableDirectories: 0, children: [] });
    assert.equal(wasShownByStorageMap(path.join(home, 'never-shown')), false);
  });
});

describe('applyTrashed', () => {
  const base = () => ({
    totalBytes: 100 * GB,
    usedBytes: 90 * GB,
    freeBytes: 10 * GB,
    categories: [
      { id: 'personal', size: 50 * GB, measurement: 'walked', paths: ['/u'], topItems: [{ name: 'work', path: '/u/work', size: 30 * GB, isDirectory: true }] },
      { id: 'app_data', size: 20 * GB, measurement: 'walked', paths: ['/u/Library/Application Support'], topItems: [] },
      { id: 'unmeasured', size: 20 * GB, measurement: 'remainder', paths: [], topItems: [] },
    ],
  });

  test('moves the size from its category to the Trash, keeping used and free space', () => {
    const map = applyTrashed(base(), [{ path: '/u/work', size: 30 * GB }]);
    const byId = Object.fromEntries(map.categories.map((c) => [c.id, c.size]));
    assert.deepEqual(byId, { personal: 20 * GB, trash: 30 * GB, app_data: 20 * GB, unmeasured: 20 * GB });
    assert.equal(map.usedBytes, 90 * GB);
    assert.equal(map.categories.find((c) => c.id === 'personal').topItems.length, 0);
    assert.equal(map.categories.at(-1).id, 'unmeasured');
  });

  test('finds the category of an item from the folder browser by its folder', () => {
    const map = applyTrashed(base(), [{ path: '/u/Library/Application Support/Big/cache', size: 5 * GB }]);
    assert.equal(map.categories.find((c) => c.id === 'app_data').size, 15 * GB);
    assert.equal(map.categories.find((c) => c.id === 'personal').size, 50 * GB);
  });

  test('never takes a category below zero and leaves the original map untouched', () => {
    const original = base();
    const map = applyTrashed(original, [{ path: '/u/work', size: 999 * GB }]);
    assert.equal(map.categories.find((c) => c.id === 'personal'), undefined); // emptied, so dropped
    assert.equal(original.categories[0].size, 50 * GB);
  });
});
