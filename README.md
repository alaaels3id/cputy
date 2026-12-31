# CPUTY

A desktop app for macOS and Windows that shows what fills your disk and helps you get the space back. In English and Arabic, with a light and a dark theme.

## What it does

- **Smart Scan**: finds caches, logs, build files, and browser files that can be removed, and shows what grew in about a week.
- **System and developer junk**: app caches, logs, Xcode DerivedData, and the caches of Homebrew, npm, pnpm, Yarn, pip, CocoaPods, Gradle, and Cargo.
- **Browsers**: cached files of Chrome, Safari, Arc, Brave, Edge, and Firefox.
- **Storage Map**: where the space on the startup disk goes, folder by folder, and how each part changed.
- **Large files, media caches, and duplicates**: the oldest copy of a duplicate is always kept.
- **App Uninstaller**:
  - macOS: removes an app together with the files it keeps elsewhere, and finds what deleted apps left behind.
  - Windows: shows what each app takes, and opens Windows Settings to uninstall it.
- **System Health**: processor, memory, and the apps that use them most.
- **Internet Speed**: download, upload, and response time.
- **Scheduled scan**: every day or every week while CPUTY is open. It only reads.

## Safety

- Scans only read. Nothing is removed until you confirm.
- Items go to the Trash (the Recycle Bin on Windows) unless you choose to delete them permanently.
- Only items a scan found can be removed, and never system folders or your main folders, such as the home folder and Documents.

On macOS, give CPUTY Full Disk Access to measure folders that macOS protects, such as Mail and Messages. If a new version asks for it again, remove CPUTY from the Full Disk Access list and add it back.

## Development

Electron, React, TypeScript, Tailwind CSS, and Vite.

```bash
npm install
npm run dev
```

Checks:

```bash
npm run typecheck
npm run lint
npm test
```

Production build:

```bash
npm run build
npm start
```

How to release: [docs/RELEASING.md](docs/RELEASING.md).
