# Releasing CPUTY for macOS

macOS builds are signed with a **Developer ID Application** certificate, use the Hardened Runtime,
and are notarized by Apple. Without this, Gatekeeper blocks the app on other Macs and
auto-update (Squirrel.Mac) refuses to install updates.

## What you need (one time)

1. **An Apple Developer Program membership** (paid). A free account cannot create Developer ID certificates.
2. **A "Developer ID Application" certificate.** In Xcode: Settings → Accounts → Manage Certificates → `+` →
   *Developer ID Application*. An "Apple Development" certificate is **not** enough: it is for running
   builds on your own devices, cannot be notarized, and the build refuses to use it (see below).
3. **Notarization credentials**, one of:
   - **Keychain profile (recommended for local builds).** Store an App Store Connect API key or an
     app-specific password once; the secret stays in your keychain:
     ```bash
     xcrun notarytool store-credentials cputy-notary
     ```
     Then set `APPLE_KEYCHAIN_PROFILE=cputy-notary` when building.
   - **App Store Connect API key (recommended for CI):** `APPLE_API_KEY` (path to the `.p8` file),
     `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`.
   - **Apple ID:** `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` (from appleid.apple.com, not your Apple ID
     password), `APPLE_TEAM_ID`.

## Build a signed, notarized release locally

With the Developer ID certificate in your login keychain:

```bash
APPLE_KEYCHAIN_PROFILE=cputy-notary npm run dist:mac
```

electron-builder finds the Developer ID certificate, signs with the Hardened Runtime and
`build/entitlements.mac.plist`, notarizes, and staples the ticket. `scripts/verify-mac-signature.js`
then checks the result and stops the build if anything is off.

To use a certificate exported as `.p12` instead of the keychain, set `CSC_LINK` (file path or base64)
and `CSC_KEY_PASSWORD`. electron-builder imports it into a temporary keychain.

## Unsigned builds

For local testing without a Developer ID certificate:

```bash
npm run dist:mac:unsigned
npm run dist:dir:unsigned   # .app only, no DMG
```

Unsigned builds run on the Mac that built them, but other Macs block them, and auto-update falls
back to the GitHub download link.

`scripts/adhoc-sign-mac.js` (an `afterPack` hook) gives these builds a complete ad-hoc signature, so
macOS can attach permissions such as Full Disk Access to the app. An ad-hoc identity belongs to one
exact build, so users may have to give the permission again after an update. A Developer ID
certificate keeps the same identity across versions.

## The signature check

electron-builder falls back to any certificate it does not recognize as an Apple distribution
certificate, and an "Apple Development" certificate passes that check. Such a build looks signed but
cannot be notarized and is rejected by Gatekeeper. So `scripts/verify-mac-signature.js` (an
`afterSign` hook) stops the build when:

- the app is signed with an Apple Development or Mac Developer certificate;
- it is signed with Developer ID but without the Hardened Runtime;
- notarization credentials are set but the app is not signed with Developer ID;
- after notarization, `spctl` does not accept the app.

If you only have an Apple Development certificate, `npm run dist:mac` stops with this error: use
`npm run dist:mac:unsigned` until you have a Developer ID certificate.

## Releasing from GitHub Actions

`.github/workflows/release-mac.yml` builds, signs, and notarizes on a `v*` tag push (or when run by
hand) and uploads the DMG, ZIP, and `latest-mac.yml` to a **draft** GitHub release, which you publish
yourself. Add these repository secrets first (Settings → Secrets and variables → Actions); until they
are all set, the workflow stops at its first step and names the missing ones:

| Secret | Value |
| --- | --- |
| `MAC_CERTIFICATE_P12_BASE64` | The Developer ID certificate and its private key exported as `.p12`, base64-encoded: `base64 -i cert.p12 \| pbcopy` |
| `MAC_CERTIFICATE_PASSWORD` | The password chosen when exporting the `.p12` |
| `APPLE_API_KEY_P8` | Contents of the App Store Connect API key file (`AuthKey_XXXX.p8`) |
| `APPLE_API_KEY_ID` | The key's ID |
| `APPLE_API_ISSUER` | The issuer ID shown above the keys list in App Store Connect |

Bump `version` in `package.json` before tagging: the release and `latest-mac.yml` use it.

## Checking a build by hand

```bash
codesign -dvv --verbose=4 release/mac-arm64/CPUTY.app   # Authority=Developer ID Application, flags=...(runtime)
spctl --assess --type execute -vv release/mac-arm64/CPUTY.app   # accepted, source=Notarized Developer ID
xcrun stapler validate release/mac-arm64/CPUTY.app
```
