// electron-builder afterSign hook: refuses macOS builds that are signed the wrong way.
//
// electron-builder falls back to any non-Apple-named certificate when no "Developer ID Application"
// certificate is found, and an "Apple Development" certificate passes that check. Such a build cannot
// be notarized and Gatekeeper rejects it on other Macs, so stop the build instead of shipping it.
// See docs/RELEASING.md.
const path = require('path');
const { spawnSync } = require('child_process');

const NOTARIZE_ENV_VARS = ['APPLE_ID', 'APPLE_API_KEY', 'APPLE_KEYCHAIN_PROFILE'];

/**
 * Classifies `codesign -dvv` output (it prints to stderr).
 * @returns {{ kind: 'unsigned' | 'adhoc' | 'developer-id' | 'development' | 'other', authority?: string, hardenedRuntime: boolean }}
 */
function classifySignature(codesignOutput) {
  const hardenedRuntime = /flags=0x[0-9a-f]*\([^)]*\bruntime\b[^)]*\)/i.test(codesignOutput);
  if (/not signed at all/i.test(codesignOutput)) return { kind: 'unsigned', hardenedRuntime: false };
  if (/^Signature=adhoc$/m.test(codesignOutput)) return { kind: 'adhoc', hardenedRuntime };

  // The first Authority line is the signing certificate itself; the next ones are its issuers.
  const authority = (codesignOutput.match(/^Authority=(.+)$/m) || [])[1];
  if (!authority) return { kind: 'other', hardenedRuntime };
  if (authority.startsWith('Developer ID Application:')) return { kind: 'developer-id', authority, hardenedRuntime };
  if (/^(Apple Development|Mac Developer):/.test(authority)) return { kind: 'development', authority, hardenedRuntime };
  return { kind: 'other', authority, hardenedRuntime };
}

/**
 * Returns the reason this signature must not ship, or null when it is acceptable.
 */
function signatureProblem(signature, { notarizing }) {
  if (signature.kind === 'development') {
    return (
      `the app was signed with a development certificate (${signature.authority}). ` +
      'It cannot be notarized and Gatekeeper rejects it on other Macs. ' +
      'Install a "Developer ID Application" certificate (or set CSC_LINK), or build unsigned with npm run dist:mac:unsigned.'
    );
  }
  if (signature.kind === 'developer-id' && !signature.hardenedRuntime) {
    return 'the app is signed with Developer ID but without the Hardened Runtime, which notarization requires.';
  }
  if (notarizing && signature.kind !== 'developer-id') {
    return `notarization credentials are set, but the app is not signed with a Developer ID certificate (found: ${signature.kind}).`;
  }
  return null;
}

async function afterSign(context) {
  if (context.electronPlatformName !== 'darwin') return;

  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  const result = spawnSync('codesign', ['-dvv', appPath], { encoding: 'utf8' });
  const signature = classifySignature(`${result.stdout || ''}${result.stderr || ''}`);
  const notarizing = NOTARIZE_ENV_VARS.some((name) => Boolean(process.env[name]));

  const problem = signatureProblem(signature, { notarizing });
  if (problem) {
    throw new Error(`[verify-mac-signature] Refusing to package: ${problem}`);
  }

  if (notarizing) {
    // electron-builder notarizes and staples before this hook runs; confirm Gatekeeper accepts the result.
    const assessment = spawnSync('spctl', ['--assess', '--type', 'execute', '-vv', appPath], { encoding: 'utf8' });
    const output = `${assessment.stdout || ''}${assessment.stderr || ''}`;
    if (assessment.status !== 0 || !/accepted/.test(output)) {
      throw new Error(`[verify-mac-signature] Gatekeeper rejected the notarized app:\n${output.trim()}`);
    }
  }

  console.log(`[verify-mac-signature] ${signature.kind}${signature.authority ? ` (${signature.authority})` : ''}${notarizing ? ', notarized and accepted by Gatekeeper' : ''}`);
}

module.exports = afterSign;
module.exports.default = afterSign;
module.exports.classifySignature = classifySignature;
module.exports.signatureProblem = signatureProblem;
