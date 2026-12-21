// Tests for electron/trayTitle.ts, against the compiled output.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { formatTrayPercent } = require('../dist-electron/trayTitle.js');

test('every value has the same number of characters', () => {
  const lengths = new Set([0, 3.2, 9.99, 42.6, 99.95, 100].map((v) => formatTrayPercent(v).length));
  assert.deepEqual([...lengths], ['100.0%'.length]);
});

test('pads with figure spaces and keeps one decimal', () => {
  assert.equal(formatTrayPercent(3.2), '\u2007\u20073.2%');
  assert.equal(formatTrayPercent(42.6), '\u200742.6%');
  assert.equal(formatTrayPercent(42), '\u200742.0%');
  assert.equal(formatTrayPercent(100), '100.0%');
});

test('keeps out-of-range values inside 0-100', () => {
  assert.equal(formatTrayPercent(-5), '\u2007\u20070.0%');
  assert.equal(formatTrayPercent(130), '100.0%');
  assert.equal(formatTrayPercent(NaN), '\u2007\u20070.0%');
});
