// Tests for electron/scanners/vmStat.ts, against the compiled output.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseVmStat } = require('../dist-electron/scanners/vmStat.js');

const output = (pageSize) => `Mach Virtual Memory Statistics: (page size of ${pageSize} bytes)
Pages free:                                     4987.
Pages active:                                    100.
Pages wired down:                                200.
Pages purgeable:                                   0.
Pages stored in compressor:                      900.
Pages occupied by compressor:                    300.
`;

test('uses the page size that vm_stat reports', () => {
  assert.deepEqual(parseVmStat(output(16384)), { activeBytes: 100 * 16384, wiredBytes: 200 * 16384, compressedBytes: 300 * 16384 });
  assert.deepEqual(parseVmStat(output(4096)), { activeBytes: 100 * 4096, wiredBytes: 200 * 4096, compressedBytes: 300 * 4096 });
});

test('reports nothing for output it cannot read', () => {
  assert.deepEqual(parseVmStat(''), { activeBytes: 0, wiredBytes: 0, compressedBytes: 0 });
});
