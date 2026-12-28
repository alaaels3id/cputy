// Tests for electron/schedule/scanSchedule.ts. Dates are in local time, like the schedule.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_SCHEDULE, nextRunAfter, withScheduleChanges } = require('../dist-electron/schedule/scanSchedule.js');

const at = (day, hour, minute = 0) => new Date(2026, 5, day, hour, minute).getTime(); // 1 June 2026 is a Monday

describe('nextRunAfter', () => {
  const daily = { frequency: 'daily', weekday: 0, hour: 10 };
  const sundays = { frequency: 'weekly', weekday: 0, hour: 10 };

  test('is null when the schedule is off', () => {
    assert.equal(nextRunAfter(DEFAULT_SCHEDULE, at(1, 9)), null);
  });
  test('is today before the hour, and tomorrow from the hour on', () => {
    assert.equal(nextRunAfter(daily, at(1, 9, 59)), at(1, 10));
    assert.equal(nextRunAfter(daily, at(1, 10)), at(2, 10));
  });
  test('is the chosen day of the week', () => {
    assert.equal(nextRunAfter(sundays, at(1, 9)), at(7, 10));
    assert.equal(nextRunAfter(sundays, at(7, 9)), at(7, 10));
    assert.equal(nextRunAfter(sundays, at(7, 11)), at(14, 10));
  });
});

test('withScheduleChanges ignores invalid and unknown values', () => {
  const current = { frequency: 'weekly', weekday: 2, hour: 8 };
  assert.deepEqual(withScheduleChanges(current, { frequency: 'hourly', weekday: 7, hour: 1.5, extra: 1 }), current);
  assert.deepEqual(withScheduleChanges(current, null), current);
  assert.deepEqual(withScheduleChanges(current, { hour: 0 }), { ...current, hour: 0 });
});
