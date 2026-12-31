# Changelog

All notable changes to the **CPUTY** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.0.2] - 2026-12-31

### Fixed
- macOS: the app now has a complete signature, so macOS can recognize it when you give it Full Disk Access. If CPUTY is already in the Full Disk Access list, remove it, add it again, and reopen the app. Until CPUTY has an Apple Developer ID certificate, an update can need the same step.

---

## [2.0.1] - 2026-12-30

### Fixed
- The scan progress bar no longer pushes the screen down when it appears; it now sits in the title bar.
- Names and sizes in the disk bar are no longer cut off in a small window.

---

## [2.0.0] - 2026-12-28

### Added
- **A new interface**: a clearer sidebar, one place to confirm every removal, light and dark themes, and rewritten English and Arabic texts.
- **What grew**: Smart Scan and the Storage Map show what grew in about a week. It appears once there are two analyses about a day apart.
- **Files of deleted apps** (macOS): App Uninstaller finds what apps that are no longer installed left behind. They can only go to the Trash.
- **Most demanding apps**: System Health lists the apps that use the processor and memory most.
- **Scheduled scan**: every day or every week while CPUTY is open, off by default. It only reads and sends a notification; it never removes anything.

### Changed
- The Storage Map lists the folders inside "Your files" and "App data" directly.
- Internet Speed no longer shows the provider and city.
- **Windows: apps are uninstalled from Windows Settings.** CPUTY used to move an app's folder to the Recycle Bin without running its uninstaller, and that folder was sometimes a guess, so another app's files could go with it.
- Windows: "Clean Inactive RAM" is gone. It reported success but freed nothing, as Windows has no such command.

### Fixed
- Items moved to the Trash no longer count as freed space.
- Windows texts name the Recycle Bin and Windows folders instead of the Trash and macOS ones.

---

## [1.7.1] - 2026-12-21

### Fixed
- **Uninstalling App Store and installer apps works.** Apps such as WhatsApp and Zoom belong to the system, and macOS protects sandboxed apps' folders, so removing them failed with "permission denied". CPUTY now moves such items to the Trash through Finder: macOS asks for your administrator password in its own dialog (CPUTY never sees it), and the first time it asks whether CPUTY may control Finder.
- A permanent delete is no longer started on an item that cannot be fully removed, so an app is never left half deleted; such items go to the Trash instead, and the result says so.

---

## [1.7.0] - 2026-12-21

### Added
- **Move items to the Trash from the Storage Map**: select items in a category or in the folder browser, check the list in the confirmation dialog, and move them to the Trash. They can be put back from the Trash, and the space is freed when it is emptied. The map updates right away, without a new analysis.

### Security
- The Storage Map can only move items it showed itself, inside your home folder or Applications, and never the home folder, Library, Documents, or system folders.

---

## [1.6.1] - 2026-12-21

### Fixed
- **Updates now install on macOS.** "Download & Install" downloaded the update but macOS's updater rejected it, because these builds are not signed with a Developer ID certificate, and the app then showed "update available" again. CPUTY now installs updates itself on such builds: it downloads the update, checks its checksum, checks that it is CPUTY at the expected version, and replaces the app once it quits.
- Release notes in the update card show as readable text instead of HTML tags.
- A failed download or install now shows its error, with links to GitHub and to try again.

> Apps on 1.6.0 or earlier have the old updater: download this version from GitHub once, and later updates install themselves.

---

## [1.6.0] - 2026-12-21

### Added
- **Storage Map**: a new page that shows where the startup disk's space goes, by category (macOS, apps, developer tools, caches, app data, your files, and more). Each category lists its largest items, any folder can be opened to drill down, and any item can be shown in Finder. It only reads: nothing is moved or deleted.
- **Full Disk Access notice**: when macOS keeps CPUTY out of protected folders, the app says so and opens the right System Settings page.
- **Log file**: CPUTY keeps a local log, which Settings → Diagnostics opens.

### Changed
- **Accurate sizes**: sizes are now what files take on disk, as Finder and `du` report, with hard links counted once.
- **Faster scans**: folders are walked in parallel, and a queue fix makes large scans several times faster.
- **Scans run in a separate process**, so the app stays responsive while scanning.

### Fixed
- The CPU percentage in the menu bar keeps a fixed width, so it no longer pushes the other menu bar icons around.
- App archives (`.asar`) inside apps are measured as files, not as folders.
- The uninstaller only lists leftovers inside their own Library folders, even for apps with unusual bundle IDs.

## [1.5.0] - 2026-12-20

### Added
- **Cancel running scans**: a Cancel button on the progress bar stops every running scan within milliseconds.
- **Real scan progress**: a sticky progress bar shows the scan's actual progress and the item being scanned, instead of a spinner.
- **Clean results banner**: after cleaning, shows the space actually freed, how many items were cleaned, and any errors, instead of an estimate.
- **macOS signing and notarization support**: builds are signed with a Developer ID certificate, use the Hardened Runtime, and are notarized when credentials are set (see `docs/RELEASING.md`). This release is still unsigned.
- Automated tests for path safety, scan progress, and the signature check (`npm test`).

### Changed
- **Safer cleaning defaults**: Trash, saved app states, system caches, system logs, and Xcode archives are no longer selected by default. The QuickLook and Photos Library targets were removed.
- **No more double counting**: browser, Spotify, Music, Homebrew, and other caches are counted once, under their own category.
- Selecting a group now cleans only the items inside it that are selected, never the whole folder.
- Disk statistics show an error instead of a made-up 512 GB fallback.

### Security
- The app can only delete paths that a scan reported, and refuses system folders and top-level user folders.
- App windows run sandboxed with context isolation, block navigation away from the app, and open external links only over https in the system browser.
- Every IPC call checks that it comes from the app's own page, and its arguments are validated.
- Removed the uninstaller launcher that ran shell commands from the renderer.
- Production builds ship with a Content Security Policy.

### Fixed
- Fixed all TypeScript errors in the renderer, and the build now type-checks first.
- Fixed the duplicate finder deleting every copy (it now keeps the original), and selections staying stuck after a new scan.
- Fixed missing translation keys in several views.

---

## [1.4.0] - 2026-09-13

### Added
- **Dedicated Settings & Preferences Architecture**:
  - Decoupled all configuration settings from the System Health view into a dedicated **Preferences & Settings** view (`SettingsView.tsx`).
  - Seamlessly integrated all configuration areas: Appearance (Dark, Light, System) with interactive live preview cards, Typography (`FontSelector`), Language (`LanguageToggle` with full RTL/LTR support), Desktop Notifications, and Software Auto-Updates (`SoftwareUpdateCard`).
  - Wired Sidebar bottom quick navigation button directly to the Settings view.
- **Speed Progression Trends Timeline Chart**:
  - Interactive SVG trend chart visualizing historical speed fluctuations across session tests.
  - Smooth cubic Bézier interpolation curves with dynamic area gradients for Download, Upload, and Latency metrics.
  - Interactive metric filters (`All Metrics`, `Download`, `Upload`, `Latency`).
  - Aggregate telemetry statistics: Peak Speed, Average Download, and Average Latency.
  - Bidirectional hover linking between timeline points and session history table rows.
  - Complete left-to-right (`dir="ltr"`) number and unit isolation for `Mbps`, `ms`, and timestamps across RTL and LTR view modes.
- **Modernized Brand Identity & High-Resolution App Icons**:
  - Generated and packaged high-resolution app icons with transparent backgrounds across all required formats: `build/icon.icns`, `build/icon.ico`, `build/icon.png`, `public/app-icon.png`, `public/favicon.svg`.
  - Updated macOS Electron patcher (`scripts/patch-electron-icon.js`) with automated LaunchServices dock and notification center cache flushes.
  - Re-aligned visual brand colors (`#805D93` purple, `#169873` emerald, `#F49FBC` rose, `#FFD3BA` peach) across cards and indicators.

### Changed
- **System Health & Hardware Telemetry Refinements**:
  - Streamlined `SystemHealthView` to focus strictly on real-time performance and system specs with zero settings clutter.
  - Redesigned the 4-tier memory breakdown (Active, Wired, Compressed, Free/Cache) into a 2×2 metric grid with dedicated numeric rows and `dir="ltr"` formatting, preventing any number clipping or ellipsis truncation.
  - Synchronized memory pressure bar segment colors with the metric badge indicators.
  - Cleaned up Arabic terminology for memory allocation (`المثبت:` for Wired Memory).

### Fixed
- Fixed text truncation in system RAM breakdown where numbers were obscured on compact card layouts.
- Fixed bidirectional text mixing with parenthesized English words in Arabic localization.
- Fixed duplicate translation keys in `LanguageContext.tsx`.

## [1.3.0] - 2026-09-08

### Added
- **Internet Speed Test**:
  - Added dedicated **Internet Speed** view under the SPEED sidebar navigation section.
  - Interactive futuristic speedometer gauge with central start test button and live real-time Mbps needle.
  - Real-time telemetry sparkline tracking instant network throughput variations.
  - Comprehensive post-test results dashboard: Download & Upload speeds, Ping, Jitter, Packet Loss, and connection stability.
  - Real-world capability matrix evaluating 4K/8K streaming, competitive low-latency gaming, and HD video conferencing.
  - Network metadata and server diagnostics (public IP, city, country, ISP, and Cloudflare edge node).
  - Session test history table with comparison metrics and quick re-test controls.
- **Application Typography & Font Customization**:
  - Added in-app Font Selector in Settings to customize the primary interface typeface.
  - Support for popular Google Fonts and system typefaces: Cairo (Arabic/English), Inter, Outfit, Roboto, Tajawal, and System Default.
  - Live typography preview box displaying real-time English and Arabic sample text.
  - Dynamic root CSS variable binding (`--app-font-family`) with persistent user preferences in `localStorage`.
- **Integrated Auto-Updater System**:
  - Built-in software update system using `electron-updater` configured for GitHub Releases (`alaaels3id/cputy`).
  - Added dedicated Software Updates card in Settings displaying current version, check for updates action, and release notes.
  - Real-time download progress bar showing transferred MB, total size, and download speed.
  - One-click restart and install action.
  - Hybrid mode: native delta updates in production and fallback GitHub API release checks in development.

### Fixed
- Fixed dropdown menu overlapping and CSS stacking context issues caused by `backdrop-filter` in settings cards.

## [1.2.0] - 2026-09-06

### Added
- **Windows Native Compatibility & Optimization**:
  - Full support for Windows 10 & 11 system caches, temporary folders, crash dumps, and prefetch storage.
  - Windows installed application scanning and residual leftovers tracking via PowerShell and registry integration.
  - Windows administrator elevated RAM purging with automated privileges handling.
  - Cross-platform hardware diagnostics covering Windows CPU load, unified RAM, and local disk volume statistics.
- **Vite Native ESM Configuration**:
  - Introduced `vite.config.mts` using explicit Module TypeScript (`.mts`) to support Vite's native config loader.
  - Suppressed native loader CommonJS warnings and added `VITE_CONFIG_NATIVE_IGNORE_WARNING` configuration.
- **Platform-Aware Build Scripts**:
  - Added OS platform guards in `scripts/patch-electron-icon.js` to automatically bypass macOS-specific utilities (`osacompile`, `codesign`, `PlistBuddy`) on Windows environments.

### Changed
- **Light Mode High-Contrast Overhaul**:
  - Overhauled light theme typography across the entire application to guarantee WCAG AAA contrast compliance (> 10:1 ratio).
  - Reworked primary action buttons (`Clean Selected`, `Free Up Inactive RAM`, modal confirmations) to render crisp, deep dark slate/spruce text (`#0F172A`) against bright aqua and emerald gradients.
  - Enhanced brand header gradient (`CPUTY PRO`) and suite subtitle with vibrant, legible slate-spruce tones instead of fading into white.
  - Updated toggle switch tracks in light mode to rich teal (`#2A666A`) with distinct borders and subtle shadows for clear active-state visibility.
  - Fixed alert slider threshold values (CPU / RAM load percentages) to bold dark mono text (`text-slate-900 font-mono`) in light mode.
  - Improved App Uninstaller row details including publisher names, application paths, version badges, and associated leftovers accordions.
- **Sidebar & Surface Polish**:
  - Boosted navigation label, category header, and size badge contrast in the light sidebar.
  - Refined local disk storage gauges and hardware specification cards.

### Fixed
- Fixed `'osacompile' is not recognized as an internal or external command` error when running `npm run dev` on Windows.
- Fixed global `.btn-solid` rule that was forcing white text on bright aqua buttons, rendering button labels invisible in light mode.
- Fixed theme toggle label invalid `light:` Tailwind pseudo-variant.

---

## [1.1.0] - 2026-09-06

### Added
- **Multilingual Support (i18n)**:
  - Added complete bilingual English and Arabic localization with smooth in-app language switching.
  - Full Right-to-Left (RTL) layout support integrated with the **Cairo** typography system.
- **Automated Desktop Notifications & Alerts**:
  - Configurable desktop notification triggers for RAM purge completions and scan completions.
  - Custom user-defined threshold sliders for High CPU and High RAM alerts.
  - Built-in sound notification toggle and test notification dispatcher.

### Changed
- Refined CleanMyMac X inspired 3D Glass Orb orbital ring animations and specular reflections.
- Enhanced memory pressure calculation to display a 4-tier visual breakdown (Active, Wired, Compressed, Free).

---

## [1.0.0] - 2026-09-06

### Initial Release
- **Smart Scan Engine**: Multi-threaded scanner across System Junk, Developer Caches, Browsers, Photos, and Large Files.
- **System Junk Cleaner**: User application caches, system diagnostic logs, crash reports, and trash bin purge.
- **Developer Caches**: Xcode DerivedData, Homebrew, npm/yarn/pnpm, pip, cargo, and Gradle build artifacts cleaner.
- **Browser & Privacy Cleaner**: Comprehensive cache and tracking cookie cleaner for Chrome, Safari, Edge, Brave, and Firefox.
- **Duplicate File Finder**: 3-stage cryptographic MD5 duplicate detector with "Smart Select Clones" automation.
- **Complete App Uninstaller**: Deep scanner for applications, preferences, application support files, and containers.
- **Real-time Hardware & Performance Monitor**: Live CPU, memory pressure, NVMe storage usage, and RAM purge utility.
- **Signature UI**: Liquid-glass dark theme with CleanMyMac X inspired aesthetic, animations, and sound effects.
