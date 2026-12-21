// Tests for electron/storage/storageMap.ts (the parts that do not touch the real disk).
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {
  planWalks,
  assembleStorageMap,
  volumeCategorySizes,
  macCategoryDefinitions,
} = require('../dist-electron/storage/storageMap.js');

const GB = 1e9;

describe('planWalks', () => {
  test("skips other categories' folders nested inside a walked folder", () => {
    const walks = planWalks([
      { id: 'caches', paths: ['/home/u/Library/Caches'] },
      { id: 'app_data', paths: ['/home/u/Library/Application Support'] },
      { id: 'device_backups', paths: ['/home/u/Library/Application Support/MobileSync/Backup'] },
      { id: 'personal', paths: ['/home/u'] },
    ]);
    const byPath = Object.fromEntries(walks.map((w) => [w.path, [...w.exclude].sort()]));
    assert.deepEqual(byPath['/home/u'], [
      '/home/u/Library/Application Support',
      '/home/u/Library/Application Support/MobileSync/Backup',
      '/home/u/Library/Caches',
    ]);
    assert.deepEqual(byPath['/home/u/Library/Application Support'], ['/home/u/Library/Application Support/MobileSync/Backup']);
    assert.deepEqual(byPath['/home/u/Library/Caches'], []);
  });

  test('walks a folder listed in two categories only once, for the first', () => {
    const walks = planWalks([
      { id: 'developer', paths: ['/opt/tools'] },
      { id: 'system_data', paths: ['/opt/tools'] },
    ]);
    assert.deepEqual(walks.map((w) => w.id), ['developer']);
  });

  test('the macOS plan never walks the same space twice', () => {
    const walks = planWalks(macCategoryDefinitions('/Users/test'));
    for (const outer of walks) {
      for (const inner of walks) {
        if (inner === outer || !inner.path.startsWith(outer.path + path.sep)) continue;
        assert.ok(outer.exclude.has(inner.path), `${outer.path} must exclude ${inner.path}`);
      }
    }
  });
});

describe('volumeCategorySizes', () => {
  test('adds up the system volumes and the VM volume', () => {
    const sizes = volumeCategorySizes([
      { roles: ['System'], usedBytes: 14 * GB },
      { roles: ['Preboot'], usedBytes: 9 * GB },
      { roles: ['Recovery'], usedBytes: 1 * GB },
      { roles: ['Data'], usedBytes: 200 * GB },
      { roles: ['VM'], usedBytes: 5 * GB },
    ]);
    assert.equal(sizes.macos, 24 * GB);
    assert.equal(sizes.virtual_memory, 5 * GB);
  });
});

describe('assembleStorageMap', () => {
  const walked = (id, size, unreadableDirectories = 0) => ({
    id,
    walkedBytes: size,
    volumeBytes: 0,
    unreadableDirectories,
    walked: [{ path: `/${id}`, result: { size, children: [{ name: 'big', path: `/${id}/big`, size, isDirectory: true }], unreadableDirectories } }],
  });

  test('categories always add up to the used space, with the rest as unmeasured', () => {
    const map = assembleStorageMap({ totalBytes: 250 * GB, freeBytes: 50 * GB }, [walked('personal', 120 * GB), walked('caches', 30 * GB)]);
    assert.equal(map.usedBytes, 200 * GB);
    const total = map.categories.reduce((sum, c) => sum + c.size, 0);
    assert.equal(total, map.usedBytes);
    assert.equal(map.categories.at(-1).id, 'unmeasured');
    assert.equal(map.categories.at(-1).size, 50 * GB);
  });

  test('sorts largest first, keeps unmeasured last, and drops empty categories', () => {
    const map = assembleStorageMap({ totalBytes: 100 * GB, freeBytes: 10 * GB }, [walked('caches', 5 * GB), walked('personal', 60 * GB), walked('trash', 0)]);
    assert.deepEqual(map.categories.map((c) => c.id), ['personal', 'caches', 'unmeasured']);
  });

  test('never reports a negative remainder when walked sizes exceed the used space', () => {
    const map = assembleStorageMap({ totalBytes: 100 * GB, freeBytes: 50 * GB }, [walked('personal', 60 * GB)]);
    assert.equal(map.categories.at(-1).size, 0);
  });

  test('marks how each category was measured', () => {
    const volumeOnly = { id: 'macos', walkedBytes: 0, volumeBytes: 20 * GB, unreadableDirectories: 0, walked: [] };
    const map = assembleStorageMap({ totalBytes: 100 * GB, freeBytes: 0 }, [volumeOnly, walked('personal', 10 * GB), walked('app_data', 5 * GB, 3)]);
    const how = Object.fromEntries(map.categories.map((c) => [c.id, c.measurement]));
    assert.deepEqual(how, { macos: 'volume', personal: 'walked', app_data: 'partial', unmeasured: 'remainder' });
  });

  test("a one-folder category lists what is inside it; a multi-folder one lists the folders", () => {
    const multi = {
      id: 'caches',
      walkedBytes: 3 * GB,
      volumeBytes: 0,
      unreadableDirectories: 0,
      walked: [
        { path: '/a', result: { size: 1 * GB, children: [], unreadableDirectories: 0 } },
        { path: '/b', result: { size: 2 * GB, children: [], unreadableDirectories: 0 } },
      ],
    };
    const map = assembleStorageMap({ totalBytes: 10 * GB, freeBytes: 0 }, [multi, walked('photos', 4 * GB)]);
    const byId = Object.fromEntries(map.categories.map((c) => [c.id, c.topItems.map((i) => i.path)]));
    assert.deepEqual(byId.caches.sort(), ['/a', '/b']);
    assert.deepEqual(byId.photos, ['/photos/big']);
  });
});
