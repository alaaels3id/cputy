import React, { useCallback, useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { applyTrashed, type TrashedItem } from '../../electron/storage/applyTrashed';
import { RevealButton } from '../components/RevealButton';
import { useLanguage } from '../context/LanguageContext';
import { createMockGrowth, createMockStorageMap } from '../mockData';
import type { StorageCategoryId, StorageEntry, StorageGrowth, StorageFolder, StorageMap } from '../types';
import {
  Button,
  ByteSize,
  CheckRow,
  Dialog,
  DISK_TONES,
  EmptyState,
  FOCUS_RING,
  IconButton,
  Notice,
  Page,
  PageHeader,
  SectionTitle,
  SegmentedControl,
  type DiskSegment,
} from '../ui';
import { formatBytes, formatChange, formatDay, formatPath, formatRelativeTime } from '../utils/formatters';
import { totalSize, withIds } from '../utils/selection';
import { treemap } from '../utils/treemap';

type FolderView = { path: string; folder: StorageFolder | null };
type Layout = 'squares' | 'list';

/** Smaller items share one square, since theirs would be too small to read or click. */
const MAX_SQUARES = 14;
/** The area of the squares is about this many times wider than tall. */
const SQUARES_ASPECT = 1.55;
const MIN_SHARE_FOR_SIZE = 14;
const MAX_LISTED = 8;

const TONES = ['disk-1', 'disk-2', 'disk-3', 'disk-4', 'disk-5', 'disk-6'] as const;
const isolate = (value: string) => `\u2066${value}\u2069`;

/** Drops trashed items from the open folders and takes their size off every folder holding them. */
function removeFromFolders(stack: FolderView[], trashed: TrashedItem[]): FolderView[] {
  return stack.map((view) => {
    if (!view.folder) return view;
    const inside = trashed.filter((item) => item.path.startsWith(view.path.endsWith('/') ? view.path : `${view.path}/`));
    if (inside.length === 0) return view;
    const removed = new Set(inside.map((item) => item.path));
    const size = Math.max(0, view.folder.size - totalSize(inside));
    return { ...view, folder: { ...view.folder, size, children: view.folder.children.filter((child) => !removed.has(child.path)) } };
  });
}

/** Smaller changes would read as zero. */
const MIN_SHOWN_CHANGE = 50 * 1024 * 1024;

const nameOfPath = (path: string, homeFolder: string) => {
  const short = formatPath(path);
  return short === '~' ? homeFolder : short;
};

/** What fills the disk: categories on one side, and what is inside the chosen one on the other. */
export const StorageMapView: React.FC = () => {
  const { text: { storageMap: text, cleaning }, language, isRTL } = useLanguage();

  const [map, setMap] = useState<StorageMap | null>(null);
  const [growth, setGrowth] = useState<StorageGrowth | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<StorageCategoryId | null>(null);
  const [folders, setFolders] = useState<FolderView[]>([]);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [layout, setLayout] = useState<Layout>('squares');
  const [confirming, setConfirming] = useState(false);
  const [trashing, setTrashing] = useState(false);
  const [notice, setNotice] = useState<{ trashed: TrashedItem[]; failed: number } | null>(null);

  useEffect(() => {
    if (!window.cputyAPI) {
      setMap(createMockStorageMap());
      return;
    }
    window.cputyAPI.getSavedStorageMap().then(
      (saved) => saved && setMap((current) => current ?? saved),
      () => undefined // The user can analyze the disk again.
    );
  }, []);

  // The saved map changes with every analysis and every item moved to the Trash.
  useEffect(() => {
    if (!map) return;
    let current = true;
    const reading = window.cputyAPI ? window.cputyAPI.getStorageGrowth() : Promise.resolve(createMockGrowth());
    reading.then(
      (next) => current && setGrowth(next),
      () => undefined // Growth is extra: the map is complete without it.
    );
    return () => {
      current = false;
    };
  }, [map]);

  // Selection never outlives the items on screen, so nothing hidden can be moved to the Trash.
  const showFolders = (next: FolderView[]) => {
    setFolders(next);
    setSelected(new Set());
  };

  const runScan = async () => {
    setScanning(true);
    setError(null);
    try {
      setMap(window.cputyAPI ? await window.cputyAPI.scanStorage() : createMockStorageMap());
      showFolders([]);
      setNotice(null);
    } catch (err) {
      // A cancelled scan keeps the previous map without an error.
      if (!/Scan cancelled/.test(String(err))) setError(String(err));
    } finally {
      setScanning(false);
    }
  };

  const openFolder = useCallback(async (path: string) => {
    setFolders((stack) => [...stack, { path, folder: null }]);
    setSelected(new Set());
    try {
      const folder = await window.cputyAPI.listStorageFolder(path);
      setFolders((stack) => stack.map((view) => (view.path === path ? { ...view, folder } : view)));
    } catch {
      setFolders((stack) => stack.filter((view) => view.path !== path));
    }
  }, []);

  const moveToTrash = async (entries: StorageEntry[]) => {
    setTrashing(true);
    try {
      const result = await window.cputyAPI.trashStorageItems(entries.map((entry) => entry.path));
      setMap((current) => current && applyTrashed(current, result.trashed));
      setFolders((stack) => removeFromFolders(stack, result.trashed));
      setSelected(new Set());
      setNotice({ trashed: result.trashed, failed: result.errors.length });
    } catch (err) {
      setError(String(err));
    } finally {
      setTrashing(false);
      setConfirming(false);
    }
  };

  const category = map?.categories.find(({ id }) => id === categoryId) ?? map?.categories[0];
  const folder = folders.at(-1);
  const entries = folder ? (folder.folder?.children ?? []) : (category?.topItems ?? []);
  const shownSize = folder ? (folder.folder?.size ?? 0) : (category?.size ?? 0);
  const selection = entries.filter((entry) => selected.has(entry.path));
  const single = selection.length === 1 ? selection[0] : null;
  const canTrash = selection.length > 0 && selection.every((entry) => entry.trashable);
  const tone = TONES[Math.max(0, Math.min(TONES.length - 1, map && category ? map.categories.indexOf(category) : 0))];

  /** An item's name. Some entries are named by their whole path. */
  const nameOf = (entry: StorageEntry) => (entry.name === entry.path ? nameOfPath(entry.path, text.homeFolder) : entry.name);

  const Back = isRTL ? ArrowRight : ArrowLeft;
  const Forward = isRTL ? ChevronLeft : ChevronRight;

  return (
    <Page>
      <PageHeader
        title={text.title}
        description={
          map
            ? `${text.usedOf(isolate(formatBytes(map.usedBytes)), isolate(formatBytes(map.totalBytes)))} · ${text.lastScan(formatRelativeTime(map.scannedAt, language), Math.round(map.durationMs / 1000))}`
            : text.subtitle
        }
        actions={
          <Button variant={map ? 'secondary' : 'primary'} disabled={scanning || trashing} onClick={runScan}>
            {scanning ? text.scanning : map ? text.rescan : text.scan}
          </Button>
        }
      />

      {error && <Notice tone="problem" title={<bdi>{error}</bdi>} dismissLabel={text.dismiss} onDismiss={() => setError(null)} />}
      {notice && (
        <Notice
          tone={notice.failed > 0 ? 'problem' : 'done'}
          title={
            notice.trashed.length > 0
              ? text.trashedNotice(notice.trashed.length, isolate(formatBytes(totalSize(notice.trashed))))
              : text.trashErrors(notice.failed)
          }
          hint={notice.trashed.length > 0 && notice.failed > 0 ? text.trashErrors(notice.failed) : undefined}
          dismissLabel={text.dismiss}
          onDismiss={() => setNotice(null)}
        />
      )}

      {!map || !category ? (
        <EmptyState title={scanning ? text.scanning : text.emptyTitle} hint={text.emptyBody} />
      ) : (
        <div className="flex items-start gap-7">
          <div className="w-70 shrink-0">
            <ul>
              {map.categories.map((entry, index) => (
                <li key={entry.id} className="border-t border-ui-line">
                  <button
                    type="button"
                    aria-pressed={entry === category}
                    onClick={() => {
                      setCategoryId(entry.id);
                      showFolders([]);
                    }}
                    className={clsx(
                      'flex min-h-14 w-full cursor-pointer items-center gap-3 px-3 py-2 text-start',
                      FOCUS_RING,
                      entry === category ? 'bg-ui-selected' : 'hover:bg-ui-selected'
                    )}
                  >
                    <span aria-hidden="true" className={clsx('h-8 w-3.5 shrink-0 rounded-xs', DISK_TONES[TONES[Math.min(index, TONES.length - 1)]])} />
                    <span className="min-w-0 flex-1 text-[15px] font-ui-semibold"><bdi>{text.categories[entry.id].name}</bdi></span>
                    <span className="text-end">
                      <ByteSize bytes={entry.size} className="text-[15px] font-ui-semibold" />
                      {Math.abs(growth?.categories[entry.id] ?? 0) >= MIN_SHOWN_CHANGE && (
                        <span className="block text-[13px] text-ui-muted"><bdi dir="ltr">{formatChange(growth?.categories[entry.id] ?? 0)}</bdi></span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {growth && <p className="mt-3 text-[13px] text-ui-muted">{text.growthHint(formatDay(growth.since, language))}</p>}
          </div>

          <section className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                {folder && (
                  <IconButton label={text.back} onClick={() => showFolders(folders.slice(0, -1))}>
                    <Back className="size-4.5" />
                  </IconButton>
                )}
                <div className="min-w-0">
                  <SectionTitle>
                    <bdi className="wrap-anywhere">{folder ? nameOfPath(folder.path, text.homeFolder) : text.categories[category.id].name}</bdi>
                  </SectionTitle>
                  <p className="text-sm text-ui-muted">
                    {folder ? folder.folder && <ByteSize bytes={shownSize} /> : text.categories[category.id].description}
                    {!folder && category.measurement === 'partial' && ` ${text.measurement.partial}.`}
                  </p>
                </div>
              </div>
              {entries.length > 0 && (
                <SegmentedControl
                  label={text.layout}
                  options={[{ value: 'squares', label: text.asSquares }, { value: 'list', label: text.asList }]}
                  value={layout}
                  onChange={setLayout}
                />
              )}
            </div>

            {folder?.folder && folder.folder.unreadableDirectories > 0 && (
              <p className="text-sm text-ui-muted">{text.folderUnreadable(folder.folder.unreadableDirectories)}</p>
            )}

            {folder && !folder.folder ? (
              <EmptyState title={text.loadingFolder} />
            ) : entries.length === 0 ? (
              category.id === 'unmeasured' && map.fullDiskAccess === 'denied' ? (
                <div>
                  <Button variant="secondary" onClick={() => window.cputyAPI?.openFullDiskAccessSettings()}>{text.unmeasuredGrant}</Button>
                </div>
              ) : (
                <EmptyState title={folder ? text.emptyFolder : text.viewOnly} />
              )
            ) : layout === 'squares' ? (
              <Squares
                entries={entries}
                size={shownSize}
                tone={tone}
                nameOf={nameOf}
                otherLabel={text.otherSmall}
                selected={selected}
                onSelect={(entry, several) =>
                  setSelected((current) => (several ? withIds(current, [entry.path], !current.has(entry.path)) : new Set([entry.path])))
                }
                onOpen={(entry) => entry.isDirectory && openFolder(entry.path)}
              />
            ) : (
              <ul>
                {entries.map((entry) => (
                  <li key={entry.path}>
                    <CheckRow
                      name={nameOf(entry)}
                      hint={formatPath(entry.path)}
                      note={entry.trashable ? undefined : text.viewOnly}
                      bytes={entry.size}
                      checked={selected.has(entry.path)}
                      onChange={entry.trashable ? (checked) => setSelected((current) => withIds(current, [entry.path], checked)) : undefined}
                      actions={
                        <>
                          <RevealButton path={entry.path} />
                          {entry.isDirectory && (
                            <IconButton label={`${text.openFolder}: ${nameOf(entry)}`} onClick={() => openFolder(entry.path)}>
                              <Forward className="size-4.5" />
                            </IconButton>
                          )}
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}

            {entries.length > 0 && (layout === 'squares' || selection.length > 0) && (
              <div className="sticky bottom-4 flex min-h-18 flex-wrap items-center justify-between gap-4 rounded-md border border-ui-line bg-ui-panel px-4 py-3">
                <div className="min-w-40 flex-1">
                  {selection.length === 0 ? (
                    <span className="text-sm text-ui-muted">{text.sizeHint}</span>
                  ) : (
                    <>
                      <div className="text-base font-ui-bold wrap-anywhere">
                        {single ? <bdi>{nameOf(single)}</bdi> : text.selectedSummary(selection.length, isolate(formatBytes(totalSize(selection))))}
                      </div>
                      <div className="text-sm text-ui-muted">
                        {single && <ByteSize bytes={single.size} />}
                        {!canTrash && ` ${text.viewOnly}`}
                      </div>
                    </>
                  )}
                </div>
                {selection.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3">
                    {single && <RevealButton path={single.path} />}
                    {single?.isDirectory && <Button variant="secondary" onClick={() => openFolder(single.path)}>{text.openFolder}</Button>}
                    {!single && <Button variant="link" onClick={() => setSelected(new Set())}>{text.clearSelection}</Button>}
                    {canTrash && <Button onClick={() => setConfirming(true)}>{text.moveToTrash}</Button>}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      <Dialog
        open={confirming}
        title={text.confirmTitle}
        onClose={() => !trashing && setConfirming(false)}
        actions={
          <>
            <Button size="lg" disabled={trashing} onClick={() => moveToTrash(selection)}>{trashing ? text.movingToTrash : text.moveToTrash}</Button>
            <Button size="lg" variant="secondary" disabled={trashing} onClick={() => setConfirming(false)}>{cleaning.cancel}</Button>
          </>
        }
      >
        <ul className="max-h-60 overflow-y-auto text-[15px]">
          {selection.slice(0, MAX_LISTED).map((entry) => (
            <li key={entry.path} className="flex justify-between gap-3 py-1">
              <bdi className="wrap-anywhere">{formatPath(entry.path)}</bdi>
              <ByteSize bytes={entry.size} className="font-ui-semibold" />
            </li>
          ))}
          {selection.length > MAX_LISTED && <li className="text-ui-muted">{text.andMore(selection.length - MAX_LISTED)}</li>}
        </ul>
        <p className="text-[15px] text-ui-muted">{text.confirmBody}</p>
      </Dialog>
    </Page>
  );
};

interface SquaresProps {
  entries: StorageEntry[];
  /** Size of the category or folder, which can be more than its entries add up to. */
  size: number;
  tone: DiskSegment['tone'];
  nameOf: (entry: StorageEntry) => string;
  otherLabel: string;
  selected: ReadonlySet<string>;
  onSelect: (entry: StorageEntry, several: boolean) => void;
  onOpen: (entry: StorageEntry) => void;
}

/** Items as areas, each as big as the space it takes. */
const Squares: React.FC<SquaresProps> = ({ entries, size, tone, nameOf, otherLabel, selected, onSelect, onOpen }) => {
  const largest = entries.slice(0, MAX_SQUARES);
  const other = Math.max(0, size - totalSize(largest));
  const tiles = treemap<{ entry: StorageEntry | null; size: number }>(
    [...largest.map((entry) => ({ entry, size: entry.size })), { entry: null, size: other }],
    SQUARES_ASPECT
  );

  return (
    <div className="relative h-110 overflow-hidden">
      {tiles.map(({ item: { entry, size: bytes }, x, y, width, height }) => {
        const label = entry ? nameOf(entry) : otherLabel;
        const hasLabel = width >= MIN_SHARE_FOR_SIZE && height >= MIN_SHARE_FOR_SIZE;
        const isSelected = entry !== null && selected.has(entry.path);
        return (
          <button
            key={entry?.path ?? 'other'}
            type="button"
            disabled={!entry}
            aria-pressed={entry ? isSelected : undefined}
            aria-label={`${label}, ${formatBytes(bytes)}`}
            title={`${label}, ${formatBytes(bytes)}`}
            onClick={(event) => entry && onSelect(entry, event.metaKey || event.ctrlKey || event.shiftKey)}
            onDoubleClick={() => entry && onOpen(entry)}
            style={{ insetInlineStart: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}
            className={clsx(
              'absolute flex flex-col items-start overflow-hidden rounded-lg border-3 border-ui-ground text-start text-sm leading-snug',
              hasLabel && 'p-2.5', // Padding would make the smallest squares wider than their share.
              'focus-visible:z-10 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ui-focus',
              !entry ? 'bg-ui-selected text-ui-muted' : ['cursor-pointer', DISK_TONES[tone]]
            )}
          >
            {isSelected && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-md border-3 border-ui-reclaim">
                <span className="absolute end-1.5 bottom-1.5 flex size-5.5 items-center justify-center rounded-full bg-ui-panel text-ui-ink">
                  <Check className="size-4" />
                </span>
              </span>
            )}
            {hasLabel && (
              <>
                <bdi className="max-w-full truncate font-ui-semibold">{label}</bdi>
                <ByteSize bytes={bytes} />
              </>
            )}
          </button>
        );
      })}
    </div>
  );
};
