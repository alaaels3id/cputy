// Tests for electron/scanProgress.ts (progress events and cancellation), against the compiled output.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  withScanProgress,
  cancelScans,
  stepProgress,
  ScanCancelledError,
} = require('../dist-electron/scanProgress.js');

let nextSenderId = 1;
function fakeSender() {
  const events = [];
  return { id: nextSenderId++, events, isDestroyed: () => false, send: (_channel, event) => events.push(event) };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

describe('withScanProgress', () => {
  test('sends started first and finished last, and returns the result', async () => {
    const sender = fakeSender();
    const result = await withScanProgress(sender, 'system', async (report) => {
      report(1, 2, 'a');
      return 'done';
    });
    assert.equal(result, 'done');
    assert.equal(sender.events[0].phase, 'started');
    assert.equal(sender.events.at(-1).phase, 'finished');
    assert.ok(sender.events.every((e) => e.scan === 'system'));
  });

  test('throttles progress updates', async () => {
    const sender = fakeSender();
    await withScanProgress(sender, 'apps', async (report) => {
      for (let i = 0; i < 1000; i++) report(i, 1000);
    });
    const progress = sender.events.filter((e) => e.phase === 'progress');
    assert.ok(progress.length <= 2, `expected at most 2 progress events, got ${progress.length}`);
  });

  test('still sends finished when the scan throws', async () => {
    const sender = fakeSender();
    await assert.rejects(withScanProgress(sender, 'photos', async () => {
      throw new Error('boom');
    }), /boom/);
    assert.equal(sender.events.at(-1).phase, 'finished');
  });
});

describe('cancelScans', () => {
  test('stops a running scan at its next report and rejects with ScanCancelledError', async () => {
    const sender = fakeSender();
    let steps = 0;
    const scan = withScanProgress(sender, 'duplicates', async (report) => {
      for (let i = 0; i < 1000; i++) {
        report(i, 1000);
        steps++;
        await tick();
      }
    });
    await tick();
    await tick();
    assert.equal(cancelScans(sender), 1);
    await assert.rejects(scan, ScanCancelledError);
    assert.ok(steps < 1000, `scan should stop early, ran ${steps} steps`);
    assert.equal(sender.events.at(-1).phase, 'finished');
    assert.equal(cancelScans(sender), 0, 'nothing is left running');
  });

  test('rejects even when the scanner swallows the cancellation', async () => {
    const sender = fakeSender();
    const scan = withScanProgress(sender, 'browsers', async (report) => {
      for (let i = 0; i < 1000; i++) {
        try {
          report(i, 1000);
        } catch {
          return 'partial';
        }
        await tick();
      }
      return 'complete';
    });
    await tick();
    cancelScans(sender);
    await assert.rejects(scan, ScanCancelledError);
  });

  test('only cancels scans started by the same window', async () => {
    const mine = fakeSender();
    const other = fakeSender();
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    const otherScan = withScanProgress(other, 'system', async (report) => {
      await gate;
      report(1, 1);
      return 'ok';
    });
    assert.equal(cancelScans(mine), 0);
    release();
    assert.equal(await otherScan, 'ok');
  });
});

describe('stepProgress', () => {
  test('maps step and fraction to completed/total', () => {
    const calls = [];
    const report = (completed, total, label) => calls.push({ completed, total, label });
    stepProgress(report, 1, 4, 0.5, 'x');
    assert.deepEqual(calls[0], { completed: 1500, total: 4000, label: 'x' });
  });

  test('clamps the fraction and ignores a missing callback', () => {
    const calls = [];
    stepProgress((c, t) => calls.push(c / t), 0, 2, 7);
    assert.equal(calls[0], 0.5);
    assert.doesNotThrow(() => stepProgress(undefined, 0, 2, 0.5));
  });
});
