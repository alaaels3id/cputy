import React, { useCallback, useEffect, useState } from 'react';
import { CleanDialog, type CleanRequest } from './components/CleanDialog';
import { CleanResultBanner, type CleanSummary } from './components/CleanResultBanner';
import type { CleanMode, CleanScreenContext } from './components/CleanScreen';
import { FullDiskAccessNotice } from './components/FullDiskAccessNotice';
import { ScanProgressBar } from './components/ScanProgressBar';
import { Sidebar } from './components/Sidebar';
import { useLanguage } from './context/LanguageContext';
import { useFullDiskAccess } from './hooks/useFullDiskAccess';
import { useScanProgress } from './hooks/useScanProgress';
import { createMockLeftovers, createMockScan, createMockStats } from './mockData';
import type { AppLeftover, DuplicateGroup, InstalledApp, ScanCategory, ScanResult, SystemStats } from './types';
import { pruneDuplicateGroups, pruneInstalledApps, pruneLeftovers, pruneScanResult } from './utils/pruneResults';
import { defaultItems, totalSize } from './utils/selection';
import { DuplicatesView } from './views/DuplicatesView';
import { JunkView, type JunkCategory } from './views/JunkView';
import { LargeFilesView } from './views/LargeFilesView';
import { SettingsView } from './views/SettingsView';
import { SmartScanView } from './views/SmartScanView';
import { SpeedTestView } from './views/SpeedTestView';
import { StorageMapView } from './views/StorageMapView';
import { SystemHealthView } from './views/SystemHealthView';
import { UninstallerView, type LeftoverSearch } from './views/UninstallerView';

type JunkResults = Record<JunkCategory, ScanResult | null>;

interface Duplicates {
  groups: DuplicateGroup[];
  /** The folder that was searched, when the user picked one. */
  folder: string | null;
  scannedAt: number;
}

export const App: React.FC = () => {
  const { text, dir } = useLanguage();
  const scanProgress = useScanProgress();
  const fullDiskAccess = useFullDiskAccess();

  const [currentCategory, setCurrentCategory] = useState<ScanCategory>('smart');
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);

  const [junk, setJunk] = useState<JunkResults>({ system: null, developer: null, browsers: null, photos: null });
  const [cloud, setCloud] = useState<ScanResult | null>(null);
  const [largeFiles, setLargeFiles] = useState<ScanResult | null>(null);
  const [duplicates, setDuplicates] = useState<Duplicates>({ groups: [], folder: null, scannedAt: 0 });
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);

  /** Null until the first search for them. */
  const [leftovers, setLeftovers] = useState<AppLeftover[] | null>(null);
  const [leftoverSearch, setLeftoverSearch] = useState<LeftoverSearch>('idle');

  const [cleanRequest, setCleanRequest] = useState<CleanRequest | null>(null);
  const [cleanSummary, setCleanSummary] = useState<CleanSummary | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      setSystemStats(window.cputyAPI ? await window.cputyAPI.getSystemStats() : createMockStats());
    } catch (err) {
      // Keep the last reading; the next one is a moment away.
      console.error('Failed to read system stats:', err);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const timer = setInterval(fetchStats, 1500);
    return () => clearInterval(timer);
  }, [fetchStats]);

  const runSmartScan = useCallback(async () => {
    setIsScanning(true);
    try {
      const api = window.cputyAPI;
      if (!api) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const mock = createMockScan();
        setJunk({ system: mock.system, developer: mock.developer, browsers: mock.browsers, photos: mock.photos });
        setCloud(mock.cloud);
        setLargeFiles(mock.largeFiles);
        setDuplicates({ groups: mock.duplicates, folder: null, scannedAt: Date.now() });
        setInstalledApps(mock.apps);
        return;
      }
      // A failed or cancelled scan resolves to null and keeps that screen's previous results.
      const [system, developer, browsers, photos, cloudAndLarge, groups, apps] = await Promise.all([
        api.scanSystemJunk().catch(() => null),
        api.scanDevJunk().catch(() => null),
        api.scanBrowsers().catch(() => null),
        api.scanPhotosJunk().catch(() => null),
        api.scanCloudAndLarge().catch(() => null),
        api.scanDuplicates().catch(() => null),
        api.scanInstalledApps().catch(() => null),
      ]);
      setJunk((previous) => ({
        system: system ?? previous.system,
        developer: developer ?? previous.developer,
        browsers: browsers ?? previous.browsers,
        photos: photos ?? previous.photos,
      }));
      if (cloudAndLarge) {
        setCloud(cloudAndLarge.cloud);
        setLargeFiles(cloudAndLarge.largeFiles);
      }
      if (groups) setDuplicates({ groups, folder: null, scannedAt: Date.now() });
      if (apps) setInstalledApps(apps);
    } finally {
      setIsScanning(false);
      fetchStats();
    }
  }, [fetchStats]);

  useEffect(() => {
    runSmartScan();
  }, [runSmartScan]);

  useEffect(
    () =>
      window.cputyAPI?.onScheduledScan((results) =>
        setJunk((previous) => ({
          system: results.system ?? previous.system,
          developer: results.developer ?? previous.developer,
          browsers: results.browsers ?? previous.browsers,
          photos: results.photos ?? previous.photos,
        }))
      ),
    []
  );

  /** Runs one screen's own scan. A failed or cancelled scan keeps the previous results. */
  const runScan = async <T,>(scan: () => Promise<T> | undefined, onResult: (result: T) => void) => {
    setIsScanning(true);
    try {
      const result = await scan();
      if (result) onResult(result);
    } catch (err) {
      console.error('Scan did not finish:', err);
    } finally {
      setIsScanning(false);
    }
  };

  // Drops cleaned paths from every result, so screens update without scanning again.
  const removeCleanedPaths = (paths: string[]) => {
    if (paths.length === 0) return;
    const cleaned = new Set(paths);
    setJunk((results) => ({
      system: pruneScanResult(results.system, cleaned),
      developer: pruneScanResult(results.developer, cleaned),
      browsers: pruneScanResult(results.browsers, cleaned),
      photos: pruneScanResult(results.photos, cleaned),
    }));
    setCloud((result) => pruneScanResult(result, cleaned));
    setLargeFiles((result) => pruneScanResult(result, cleaned));
    setDuplicates((current) => ({ ...current, groups: pruneDuplicateGroups(current.groups, cleaned) }));
    setInstalledApps((apps) => pruneInstalledApps(apps, cleaned));
    setLeftovers((current) => current && pruneLeftovers(current, cleaned));
  };

  const executeClean = async ({ paths, size }: CleanRequest, mode: CleanMode) => {
    setCleanRequest(null);
    setCleanSummary(null);

    if (!window.cputyAPI) {
      // Sample data in a browser: nothing is deleted.
      removeCleanedPaths(paths);
      const permanent = mode === 'permanent';
      setCleanSummary({ freedBytes: permanent ? size : 0, trashedBytes: permanent ? 0 : size, cleanedCount: paths.length, errors: [] });
      return;
    }

    setIsCleaning(true);
    try {
      const result = await window.cputyAPI.cleanItems(paths, mode === 'permanent');
      removeCleanedPaths(result.cleanedPaths);
      setCleanSummary({ ...result, cleanedCount: result.cleanedPaths.length });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setCleanSummary({ freedBytes: 0, trashedBytes: 0, cleanedCount: 0, errors: [message] });
    } finally {
      setIsCleaning(false);
      fetchStats();
    }
  };

  // The Trash can be undone, so only a permanent delete asks again.
  const handleClean: CleanScreenContext['onClean'] = (items, mode) => {
    const request = { paths: items.map((item) => item.path), size: totalSize(items) };
    if (mode === 'trash') executeClean(request, mode);
    else setCleanRequest({ ...request, mode });
  };

  const handleCleanAll = () => {
    const items = Object.values(junk).flatMap(defaultItems);
    setCleanRequest({ paths: items.map((item) => item.path), size: totalSize(items) });
  };

  const handleUninstall = (selection: { app: InstalledApp; paths: string[] }[]) => {
    setCleanRequest({
      paths: selection.flatMap((entry) => entry.paths),
      size: selection.reduce((sum, entry) => sum + entry.app.totalSize, 0),
      title: text.uninstallTitle(selection.length, selection[0]?.app.name ?? ''),
      description: text.uninstallDesc,
    });
  };

  const handleRemoveLeftovers = (selection: AppLeftover[]) => {
    const { leftoverTitle, leftoverBody } = text.screens.uninstaller;
    setCleanRequest({
      paths: selection.flatMap((leftover) => leftover.files.map((file) => file.path)),
      size: totalSize(selection.map((leftover) => ({ size: leftover.totalSize }))),
      title: leftoverTitle(selection.length, `\u2068${selection[0]?.name ?? ''}\u2069`),
      description: leftoverBody,
      // Only the Trash, so a wrong guess can be undone.
      mode: 'trash',
    });
  };

  const scanLeftovers = async () => {
    setLeftoverSearch('running');
    try {
      setLeftovers(window.cputyAPI ? await window.cputyAPI.scanLeftovers() : createMockLeftovers());
      setLeftoverSearch('idle');
    } catch (err) {
      console.error('Could not look for files of deleted apps:', err);
      setLeftoverSearch('failed');
    }
  };

  const rescanApps = () => {
    const api = window.cputyAPI;
    if (api) runScan(() => api.scanInstalledApps(), setInstalledApps);
    else runSmartScan();
  };

  const rescanLargeFiles = () => {
    const api = window.cputyAPI;
    if (!api) {
      runSmartScan();
      return;
    }
    runScan(() => api.scanCloudAndLarge(), (result) => {
      setCloud(result.cloud);
      setLargeFiles(result.largeFiles);
    });
  };

  const scanDuplicatesIn = (folder: string) =>
    runScan(
      () => window.cputyAPI?.scanDuplicates(folder),
      (groups) => setDuplicates({ groups, folder, scannedAt: Date.now() })
    );

  const disk = {
    totalBytes: systemStats?.storage.totalBytes ?? 0,
    usedBytes: systemStats?.storage.usedBytes ?? 0,
  };
  const diskName = systemStats?.storage.diskName ?? text.macintoshHD;
  const sizeOf = (category: JunkCategory) => totalSize(defaultItems(junk[category]));
  const reclaimable = { system: sizeOf('system'), developer: sizeOf('developer'), browsers: sizeOf('browsers'), photos: sizeOf('photos') };
  const cleanScreen: CleanScreenContext = { disk, isScanning, isCleaning, onClean: handleClean };

  const renderScreen = () => {
    switch (currentCategory) {
      case 'system':
      case 'developer':
      case 'browsers':
      case 'photos': {
        const result = junk[currentCategory];
        return (
          <JunkView
            key={`${currentCategory}-${result?.scannedAt}`}
            {...cleanScreen}
            category={currentCategory}
            result={result}
            onRescan={runSmartScan}
          />
        );
      }
      case 'cloud':
      case 'large_files':
        return <LargeFilesView key={largeFiles?.scannedAt} {...cleanScreen} largeFiles={largeFiles} cloud={cloud} onRescan={rescanLargeFiles} />;
      case 'duplicates':
        return (
          <DuplicatesView
            key={duplicates.scannedAt}
            {...cleanScreen}
            groups={duplicates.groups}
            folder={duplicates.folder}
            onScanFolder={scanDuplicatesIn}
          />
        );
      case 'uninstaller':
        return (
          <UninstallerView
            apps={installedApps}
            leftovers={leftovers}
            leftoverSearch={leftoverSearch}
            isScanning={isScanning}
            isCleaning={isCleaning}
            onUninstall={handleUninstall}
            onRemoveLeftovers={handleRemoveLeftovers}
            onRescan={rescanApps}
            onScanLeftovers={scanLeftovers}
          />
        );
      case 'monitor':
        return <SystemHealthView stats={systemStats} onRefresh={fetchStats} />;
      case 'speed_test':
        return <SpeedTestView />;
      case 'storage':
        return <StorageMapView />;
      case 'settings':
        return <SettingsView />;
      default:
        return (
          <SmartScanView
            results={junk}
            disk={disk}
            diskName={diskName}
            isScanning={isScanning}
            isCleaning={isCleaning}
            onScan={runSmartScan}
            onClean={handleCleanAll}
            onOpenCategory={setCurrentCategory}
          />
        );
    }
  };

  return (
    // The sidebar stays on the left in both languages, under the macOS traffic lights.
    <div dir="ltr" className="flex h-screen w-screen select-none overflow-hidden bg-ui-ground">
      <Sidebar
        current={currentCategory}
        onSelect={setCurrentCategory}
        disk={disk}
        diskName={diskName}
        reclaimable={{ ...reclaimable, smart: Object.values(reclaimable).reduce((sum, bytes) => sum + bytes, 0) }}
      />
      <div dir={dir} className="flex min-w-0 flex-1 flex-col font-ui-regular text-ui-ink">
        <div className="titlebar-drag-region h-7 shrink-0">
          <ScanProgressBar progress={scanProgress} onCancel={() => window.cputyAPI?.cancelScans()} />
        </div>
        <main className="min-h-0 flex-1 overflow-y-auto">
          {fullDiskAccess.showNotice && (
            <FullDiskAccessNotice
              onOpenSettings={() => window.cputyAPI?.openFullDiskAccessSettings()}
              onDismiss={fullDiskAccess.dismiss}
            />
          )}
          {cleanSummary && <CleanResultBanner summary={cleanSummary} onDismiss={() => setCleanSummary(null)} />}
          {renderScreen()}
        </main>
        {cleanRequest && (
          <CleanDialog
            request={cleanRequest}
            onConfirm={(mode) => executeClean(cleanRequest, mode)}
            onClose={() => setCleanRequest(null)}
          />
        )}
      </div>
    </div>
  );
};
