// Tests for electron/permissions.ts, against the compiled output.
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { classifyProbes } = require('../dist-electron/permissions.js');

test('one readable protected folder means access is granted', () => {
  assert.equal(classifyProbes(['denied', 'readable', 'missing']), 'granted');
});

test('a refused folder with none readable means access is denied', () => {
  assert.equal(classifyProbes(['denied', 'missing', 'missing']), 'denied');
});

test('nothing found at all is unknown, not denied', () => {
  assert.equal(classifyProbes(['missing', 'missing']), 'unknown');
});

