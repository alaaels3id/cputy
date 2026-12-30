import React, { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { useLanguage } from '../context/LanguageContext';
import { createMockGrowth } from '../mockData';
import type { ScanResult, StorageGrowth, StorageMap } from '../types';
import { Button, ByteSize, DiskBar, FactList, FOCUS_RING, SectionTitle } from '../ui';
import { diskSegments, type DiskUsage } from '../utils/diskSegments';
import { formatBytes, formatChange, formatDay, formatPath, formatRelativeTime, formatWeekdayTime } from '../utils/formatters';
import { defaultItems, totalSize } from '../utils/selection';
import type { JunkCategory } from './JunkView';

interface SmartScanViewProps {
  results: Record<JunkCategory, ScanResult | null>;
  disk: DiskUsage;
  diskName: string;
  isScanning: boolean;
  isCleaning: boolean;
  onScan: () => void;
  onClean: () => void;
  onOpenCategory: (category: JunkCategory) => void;
}

const MAX_GROWN = 4;
const isolate = (value: string) => `\u2066${value}\u2069`;

/** How much space can come back, where it is, and one button to get it. */
export const SmartScanView: React.FC<SmartScanViewProps> = ({
  results,
  disk,
  diskName,
  isScanning,
  isCleaning,
  onScan,
  onClean,
  onOpenCategory,
}) => {
  const { t, language, text: { cleaning: text, storageMap } } = useLanguage();
  const [map, setMap] = useState<StorageMap | null>(null);
  const [growth, setGrowth] = useState<StorageGrowth | null>(null);
  const [nextScanAt, setNextScanAt] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    const api = window.cputyAPI;
    if (!api) {
      setGrowth(createMockGrowth());
      return;
    }
    api.getSavedStorageMap().then(
      (saved) => current && setMap(saved),
      () => undefined // Without a map the bar shows used space as one part.
    );
    // Both are extra: without them the screen only leaves their part out.
    api.getStorageGrowth().then((saved) => current && setGrowth(saved), () => undefined);
    api.getScanSchedule().then((schedule) => current && setNextScanAt(schedule.nextRunAt), () => undefined);
    return () => {
      current = false;
    };
    // A scheduled scan brings new results together with a new map.
  }, [results]);

  // Only what is selected from the start: the number shown is the number the button cleans.
  const sources = (
    [
      { id: 'system', name: t('systemJunk') },
      { id: 'developer', name: t('developerJunk') },
      { id: 'browsers', name: t('browsersPrivacy') },
      { id: 'photos', name: t('photosMedia') },
    ] as const
  )
    .map((source) => ({ ...source, bytes: totalSize(defaultItems(results[source.id])) }))
    .sort((a, b) => b.bytes - a.bytes);
  const reclaimable = Object.values(results).flatMap(defaultItems);
  const bytes = totalSize(reclaimable);
  const largest = sources[0].bytes;
  const scannedAt = Math.max(...Object.values(results).map((result) => result?.scannedAt ?? 0));
  const [number, unit] = formatBytes(bytes).split(' ');

  const hasSpace = bytes > 0;
  const grown = growth?.items.slice(0, MAX_GROWN) ?? [];
  const hasAside = grown.length > 0 || nextScanAt !== null;
  const title = hasSpace ? text.reclaimable : isScanning ? text.scanning : scannedAt ? text.nothingFound : text.notScanned;
  const hint =
    isScanning && !hasSpace
      ? text.notScannedHint
      : scannedAt
        ? hasSpace ? text.scanned(formatRelativeTime(scannedAt, language)) : text.nothingFoundHint
        : text.notScannedHint;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-8 pt-1 pb-8">
      <section className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-wrap items-end gap-4.5">
          {hasSpace && (
            <div dir="ltr" className="text-[96px] leading-[.86] font-ui-bold tracking-[-0.04em] text-ui-reclaim">
              {number}
              <span className="ms-2 text-[34px]">{unit}</span>
            </div>
          )}
          <div>
            <h1 className="text-2xl leading-snug font-ui-bold">{title}</h1>
            <p className="text-[15px] text-ui-muted">{hint}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button size="lg" variant={hasSpace ? 'secondary' : 'primary'} disabled={isScanning || isCleaning} onClick={onScan}>
            {/* The label stays during a rescan: a wider one could wrap the buttons and move the screen. */}
            {scannedAt ? text.scanAgain : isScanning ? text.scanning : text.scan}
          </Button>
          {hasSpace && (
            <Button size="lg" disabled={isScanning || isCleaning} onClick={onClean}>
              {isCleaning ? text.cleaning : <>{text.clean} <ByteSize bytes={bytes} /></>}
            </Button>
          )}
        </div>
      </section>

      {disk.totalBytes > 0 && (
        <section className="flex flex-col gap-2.5">
          <div className="flex flex-wrap justify-between gap-3 text-[15px]">
            <h2 className="font-ui-semibold"><bdi>{diskName}</bdi></h2>
            <span className="text-ui-muted">
              {text.usedOf} <ByteSize bytes={disk.usedBytes} /> {text.of} <ByteSize bytes={disk.totalBytes} />
            </span>
          </div>
          <DiskBar
            detailed
            totalBytes={disk.totalBytes}
            label={text.diskBarLabel(isolate(formatBytes(disk.usedBytes)), isolate(formatBytes(disk.totalBytes)), isolate(formatBytes(bytes)))}
            segments={diskSegments(disk, reclaimable, map, {
              used: text.used,
              other: text.other,
              reclaim: text.canBeFreed,
              free: text.freeSpace,
              categories: storageMap.categories,
            })}
          />
        </section>
      )}

      <div className={clsx('grid gap-x-12 gap-y-7', hasSpace && hasAside && 'lg:grid-cols-[3fr_2fr]')}>
        {hasSpace && (
          <section>
            <h2 className="mb-2.5 text-lg font-ui-bold">{text.whereFrom}</h2>
            <ul>
              {sources.filter((source) => source.bytes > 0).map((source) => (
                <li key={source.id} className="border-t border-ui-line">
                  <button
                    type="button"
                    onClick={() => onOpenCategory(source.id)}
                    className={`-mx-3 flex w-[calc(100%+1.5rem)] cursor-pointer items-center gap-3.5 rounded-sm px-3 py-2.5 text-start hover:bg-ui-selected ${FOCUS_RING}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-ui-semibold">{source.name}</span>
                      <span className="block text-sm text-ui-muted">{text.sources[source.id]}</span>
                    </span>
                    <span aria-hidden="true" className="h-2 w-24 overflow-hidden xl:w-40 rounded-xs bg-ui-selected">
                      <span className="block h-full bg-ui-reclaim" style={{ width: `${largest > 0 ? (source.bytes / largest) * 100 : 0}%` }} />
                    </span>
                    <ByteSize bytes={source.bytes} className="w-20 text-end text-base font-ui-semibold" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {hasAside && (
          <div className="flex flex-col gap-7">
            {growth && grown.length > 0 && (
              <section>
                <div className="mb-2.5"><SectionTitle>{text.grewSince(formatDay(growth.since, language))}</SectionTitle></div>
                <ul>
                  {grown.map((item) => (
                    <li key={item.path} title={formatPath(item.path)} className="flex min-h-12 items-center justify-between gap-3 border-t border-ui-line text-base">
                      <span dir="ltr" className="min-w-0 truncate">{item.name === item.path ? formatPath(item.path) : item.name}</span>
                      <bdi dir="ltr" className="whitespace-nowrap font-ui-semibold">{formatChange(item.growth)}</bdi>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {nextScanAt !== null && <FactList facts={[{ label: text.nextScan, value: formatWeekdayTime(nextScanAt, language) }]} />}
          </div>
        )}
      </div>
    </div>
  );
};
