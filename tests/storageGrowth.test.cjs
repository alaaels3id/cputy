// Tests for electron/storage/storageGrowth.ts.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { addSnapshot, measureGrowth, takeSnapshot } = require('../dist-electron/storage/storageGrowth.js');

const GB = 1024 ** 3;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 5, 20, 12).getTime();
const LIMIT = 20;

function map(daysAgo, items, fullDiskAccess = 'granted') {
  const topItems = Object.entries(items).map(([name, size]) => ({ name, path: `/u/${name}`, size: size * GB, isDirectory: true }));
  const size = topItems.reduce((sum, item) => sum + item.size, 0);
  return {
    scannedAt: NOW - daysAgo * DAY,
    fullDiskAccess,
    categories: [
      { id: 'personal', size, topItems },
      { id: 'unmeasured', size: daysAgo * GB, topItems: [] },
    ],
  };
}
const history = (...maps) => maps.map(takeSnapshot);

describe('measureGrowth', () => {
  test('compares with the analysis nearest to a week before', () => {
    const past = history(map(30, { work: 1 }), map(8, { work: 4 }), map(2, { work: 9 }));
    const growth = measureGrowth(map(0, { work: 10 }), past, LIMIT);
    assert.equal(growth.since, NOW - 8 * DAY);
    assert.deepEqual(growth.items, [{ path: '/u/work', name: 'work', growth: 6 * GB }]);
    assert.deepEqual(growth.categories, { personal: 6 * GB });
  });

  test('has nothing to say without an analysis at least a day older', () => {
    assert.equal(measureGrowth(map(0, { work: 10 }), history(map(0, { work: 10 }), map(0.2, { work: 1 })), LIMIT), null);
  });

  test('does not take newly readable folders for growth', () => {
    assert.equal(measureGrowth(map(0, { Mail: 10 }, 'granted'), history(map(7, {}, 'denied')), LIMIT), null);
  });

  test('counts a new item whole, and leaves out what shrank or hardly changed', () => {
    const growth = measureGrowth(map(0, { new: 3, less: 1, same: 5.01 }), history(map(7, { less: 2, same: 5 })), LIMIT);
    assert.deepEqual(growth.items.map(({ name, growth }) => [name, growth / GB]), [['new', 3]]);
  });

  test('counts only sure growth for an item an earlier full list left out', () => {
    const growth = measureGrowth(map(0, { a: 6, c: 5 }), history(map(7, { a: 6, b: 2 })), 2);
    assert.deepEqual(growth.items.map(({ name, growth }) => [name, growth / GB]), [['c', 3]]);
  });
});

test('addSnapshot keeps one snapshot a day and drops the old ones', () => {
  const past = history(map(40, { a: 1 }), map(7, { a: 2 }), map(0.1, { a: 3 }));
  const kept = addSnapshot(past, takeSnapshot(map(0, { a: 4 })));
  assert.deepEqual(kept.map((snapshot) => snapshot.categories[0].size / GB), [2, 4]);
});
