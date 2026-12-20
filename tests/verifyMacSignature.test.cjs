// Tests for scripts/verify-mac-signature.js, using sample `codesign -dvv` output.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { classifySignature, signatureProblem } = require('../scripts/verify-mac-signature.js');

const signed = (authority, flags = '0x10000(runtime)') => `Executable=/tmp/CPUTY.app/Contents/MacOS/CPUTY
Identifier=com.cputy.app
Format=app bundle with Mach-O thin (arm64)
CodeDirectory v=20500 size=1234 flags=${flags} hashes=28+7 location=embedded
Signature size=9000
Authority=${authority}
Authority=Developer ID Certification Authority
Authority=Apple Root CA
TeamIdentifier=ABCDE12345`;

const SAMPLES = {
  developerId: signed('Developer ID Application: Example Dev (ABCDE12345)'),
  developerIdNoRuntime: signed('Developer ID Application: Example Dev (ABCDE12345)', '0x0(none)'),
  development: signed('Apple Development: dev@example.com (ABCDE12345)'),
  adhoc: `Executable=/tmp/CPUTY.app/Contents/MacOS/CPUTY
CodeDirectory v=20400 size=1234 flags=0x20002(adhoc,linker-signed) hashes=28+0 location=embedded
Signature=adhoc`,
  unsigned: '/tmp/CPUTY.app: code object is not signed at all',
};

describe('classifySignature', () => {
  test('recognizes each kind of signature', () => {
    assert.equal(classifySignature(SAMPLES.developerId).kind, 'developer-id');
    assert.equal(classifySignature(SAMPLES.development).kind, 'development');
    assert.equal(classifySignature(SAMPLES.adhoc).kind, 'adhoc');
    assert.equal(classifySignature(SAMPLES.unsigned).kind, 'unsigned');
  });

  test('reads the Hardened Runtime flag', () => {
    assert.equal(classifySignature(SAMPLES.developerId).hardenedRuntime, true);
    assert.equal(classifySignature(SAMPLES.developerIdNoRuntime).hardenedRuntime, false);
  });

  test('uses the first Authority line, the signing certificate', () => {
    assert.equal(classifySignature(SAMPLES.developerId).authority, 'Developer ID Application: Example Dev (ABCDE12345)');
  });
});

describe('signatureProblem', () => {
  const check = (sample, notarizing = false) => signatureProblem(classifySignature(sample), { notarizing });

  test('accepts Developer ID with the Hardened Runtime, with or without notarization', () => {
    assert.equal(check(SAMPLES.developerId), null);
    assert.equal(check(SAMPLES.developerId, true), null);
  });

  test('refuses a development certificate', () => {
    assert.match(check(SAMPLES.development), /development certificate/);
  });

  test('refuses Developer ID without the Hardened Runtime', () => {
    assert.match(check(SAMPLES.developerIdNoRuntime), /Hardened Runtime/);
  });

  test('allows unsigned and ad-hoc builds only when not notarizing', () => {
    assert.equal(check(SAMPLES.adhoc), null);
    assert.equal(check(SAMPLES.unsigned), null);
    assert.match(check(SAMPLES.adhoc, true), /not signed with a Developer ID/);
  });
});
