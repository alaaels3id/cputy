// Tests for electron/scanners/leftovers.ts: files of apps in use must never be reported.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { appNameOf, bundleIdOf, findLeftovers } = require('../dist-electron/scanners/leftovers.js');

const container = (name) => ({ folder: 'Containers', name });
const none = { bundleIds: [], appNames: [] };
const namesIn = (groups) => groups.flatMap((group) => group.entries.map((entry) => `${entry.folder}/${entry.name}`));

describe('findLeftovers', () => {
  test('groups everything a deleted app left', () => {
    const groups = findLeftovers(
      [
        container('com.acme.Paint'),
        container('com.acme.Paint.Widget'),
        { folder: 'Preferences', name: 'com.acme.Paint.plist' },
        { folder: 'HTTPStorages', name: 'com.acme.Paint.binarycookies' },
        { folder: 'Application Support', name: 'Paint' },
        { folder: 'Application Support', name: 'Painter' },
      ],
      none
    );
    assert.equal(groups.length, 1);
    assert.equal(groups[0].name, 'Paint');
    assert.deepEqual(namesIn(groups), [
      'Containers/com.acme.Paint',
      'Containers/com.acme.Paint.Widget',
      'Preferences/com.acme.Paint.plist',
      'HTTPStorages/com.acme.Paint.binarycookies',
      'Application Support/Paint',
    ]);
  });

  test('reports nothing of a vendor that still has something installed', () => {
    const entries = [container('com.acme.Paint'), container('COM.Acme.Other')];
    assert.deepEqual(findLeftovers(entries, { bundleIds: ['com.acme.helper.daemon'], appNames: [] }), []);
  });

  test('ignores tools and libraries, which no app folder vouches for', () => {
    const entries = [
      { folder: 'Application Support', name: 'com.vercel.cli' },
      { folder: 'Preferences', name: 'org.jcef.jcef.plist' },
      { folder: 'Caches', name: 'com.juce.locks' },
    ];
    assert.deepEqual(findLeftovers(entries, none), []);
  });

  test('never reports Apple, CPUTY, Java, or names that are not identifiers', () => {
    const entries = ['com.apple.mail', 'maccatalyst.com.apple.News', 'com.cputy.app', 'net.java.openjdk.java', 'Slack', '../../Documents', 'J8RPQ294UB.com.acme.Paint/..'];
    assert.deepEqual(findLeftovers(entries.map(container), none), []);
  });

  test("leaves a folder with the app's plain name when an installed app has that name too", () => {
    const entries = [container('com.acme.Paint'), { folder: 'Application Support', name: 'Paint' }];
    const groups = findLeftovers(entries, { bundleIds: ['org.other.paint'], appNames: ['Paint Pro'] });
    assert.deepEqual(namesIn(groups), ['Containers/com.acme.Paint']);
  });
});

test('bundleIdOf reads the identifier from each kind of name', () => {
  assert.equal(bundleIdOf({ folder: 'Preferences', name: 'com.acme.Paint.plist' }), 'com.acme.Paint');
  assert.equal(bundleIdOf({ folder: 'Preferences', name: 'com.acme.Paint.lock' }), null);
  assert.equal(bundleIdOf({ folder: 'Saved Application State', name: 'com.acme.Paint.savedState' }), 'com.acme.Paint');
});

test('appNameOf falls back to the vendor when the last part says nothing', () => {
  assert.equal(appNameOf('com.tinyapp.TablePlus'), 'TablePlus');
  assert.equal(appNameOf('com.brave.Browser'), 'Brave');
  assert.equal(appNameOf('com.acme.230313mzl4w4u92'), 'Acme');
});
