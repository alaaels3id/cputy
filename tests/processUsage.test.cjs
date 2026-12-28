// Tests for electron/scanners/processUsage.ts, with output in the shape of the real commands.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { appOfProcess, largestApps, parseTop, parseWindowsProcesses } = require('../dist-electron/scanners/processUsage.js');

const MB = 1024 ** 2;

test('parseTop reads the last sample only, and joins it with the command paths', () => {
  const top = ['Processes: 2 total', '', 'PID    %CPU MEM', '10     99.9 1M', '', 'Processes: 2 total', '', 'PID    %CPU MEM', '10     12.5 141M-', '11*    0.0  13G+', '99     5.0  2M'].join('\n');
  const ps = '   10 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome\n   11 /usr/libexec/mds stores\n';
  assert.deepEqual(parseTop(top, ps), [
    { name: 'Google Chrome', cpuPercent: 12.5, memoryBytes: 141 * MB },
    { name: 'mds stores', cpuPercent: 0, memoryBytes: 13 * 1024 * MB },
  ]);
});

test('a helper belongs to the app around it', () => {
  assert.equal(appOfProcess('/Applications/Chrome.app/Contents/Frameworks/Helper (GPU).app/Contents/MacOS/Helper'), 'Chrome');
});

test('largestApps adds up processes and shares the processor between its cores', () => {
  const [chrome] = largestApps(
    [
      { name: 'Chrome', cpuPercent: 80, memoryBytes: 100 },
      { name: 'Chrome', cpuPercent: 40, memoryBytes: 50 },
    ],
    8
  );
  assert.deepEqual(chrome, { name: 'Chrome', cpuPercent: 15, memoryBytes: 150 });
});

test('largestApps keeps an idle app that takes a lot of memory', () => {
  const busy = Array.from({ length: 20 }, (_, i) => ({ name: `busy${i}`, cpuPercent: 10 + i, memoryBytes: 1 }));
  const apps = largestApps([...busy, { name: 'idle', cpuPercent: 0, memoryBytes: 1000 }], 1);
  assert.ok(apps.some((app) => app.name === 'idle'));
});

test('parseWindowsProcesses drops the totals and the instance numbers', () => {
  const json = JSON.stringify([
    { Name: '_Total', PercentProcessorTime: 800, WorkingSetPrivate: 1 },
    { Name: 'Idle', PercentProcessorTime: 700, WorkingSetPrivate: 1 },
    { Name: 'chrome#3', PercentProcessorTime: 6, WorkingSetPrivate: 2048 },
  ]);
  assert.deepEqual(parseWindowsProcesses(json), [{ name: 'chrome', cpuPercent: 6, memoryBytes: 2048 }]);
});
