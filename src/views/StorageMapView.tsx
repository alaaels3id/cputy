import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, FolderOpen, HardDrive, Loader2, PieChart, ShieldAlert, Trash2, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatBytes } from '../utils/formatters';
import type { StorageCategory, StorageCategoryId, StorageEntry, StorageFolder, StorageMap } from '../types';
import { STORAGE_MAP_TEXT } from './storageMap/text';
import { applyTrashed, type TrashedItem } from '../../electron/storage/applyTrashed';

type FolderView = { path: string; folder: StorageFolder | null };

/** Drops trashed items from the open folders and takes their size off every folder holding them. */
function removeFromFolders(stack: FolderView[], trashed: TrashedItem[]): FolderView[] {
  return stack.map((view) => {
    if (!view.folder) return view;
    const inside = trashed.filter((item) => item.path.startsWith(view.path.endsWith('/') ? view.path : `${view.path}/`));
    if (inside.length === 0) return view;
    const removed = new Set(inside.map((item) => item.path));
    const size = Math.max(0, view.folder.size - inside.reduce((total, item) => total + item.size, 0));
    return { ...view, folder: { ...view.folder, size, children: view.folder.children.filter((child) => !removed.has(child.path)) } };
  });
}

/**
 * Colors follow the category, never its rank (dataviz skill: validated categorical palette, both
 * modes). Categories without a slot, and categories under 1% of the used space, share the neutral
 * "other" color; "unmeasured" is hatched. Identity never relies on color alone: every category is
 * named in the list below the bar, with its size.
 */
const SLOTS: Partial<Record<StorageCategoryId, number>> = {
  personal: 1,
  app_data: 2,
  applications: 3,
  developer: 4,
  caches: 5,
  system_data: 6,
  macos: 7,
  photos: 8,
};
const MIN_SHARE_FOR_COLOR = 0.01;

const VIZ_STYLE = `
.storage-viz {
  --series-1: #338ced; --series-2: #e76624; --series-3: #00a888; --series-4: #d28e05;
  --series-5: #e24d8b; --series-6: #0aac23; --series-7: #9887ef; --series-8: #eb6263;
  --series-other: #6b5a78; --series-free: rgba(255, 255, 255, 0.08); --series-gap: #1E1228;
  --hatch: repeating-linear-gradient(135deg, #6b5a78 0 3px, transparent 3px 7px);
}
.light .storage-viz {
  --series-1: #257de0; --series-2: #f47230; --series-3: #00b894; --series-4: #f2a600;
  --series-5: #ee7fac; --series-6: #008a17; --series-7: #6a4ce2; --series-8: #ec4647;
  --series-other: #a99bb4; --series-free: rgba(128, 93, 147, 0.10); --series-gap: #FFFFFF;
  --hatch: repeating-linear-gradient(135deg, #a99bb4 0 3px, transparent 3px 7px);
}`;

function swatchFor(category: StorageCategory, usedBytes: number): string {
  if (category.id === 'unmeasured') return 'var(--hatch)';
  const slot = SLOTS[category.id];
  if (!slot || category.size / Math.max(1, usedBytes) < MIN_SHARE_FOR_COLOR) return 'var(--series-other)';
  return `var(--series-${slot})`;
}

function percent(part: number, whole: number): string {
  if (whole <= 0) return '0%';
  const value = (part / whole) * 100;
  return `${value < 1 && value > 0 ? '<1' : Math.round(value)}%`;
}

function timeAgo(timestamp: number, language: 'en' | 'ar'): string {
  const rtf = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  const minutes = Math.round((timestamp - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
  return rtf.format(Math.round(hours / 24), 'day');
}

/** Shows a path with the home folder as ~, and the name alone when it is inside the parent. */
function displayName(entry: StorageEntry, home: string | null): string {
  if (entry.name !== entry.path) return entry.name;
  return home && entry.path.startsWith(home) ? `~${entry.path.slice(home.length)}` : entry.path;
}

export const StorageMapView: React.FC = () => {
  const { language, isRTL } = useLanguage();
  const text = STORAGE_MAP_TEXT[language];

  const [map, setMap] = useState<StorageMap | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<StorageCategoryId | null>(null);
  const [hovered, setHovered] = useState<StorageCategoryId | 'free' | null>(null);
  const [folderStack, setFolderStack] = useState<FolderView[]>([]);
  const [selected, setSelected] = useState<Map<string, StorageEntry>>(new Map());
  const [confirming, setConfirming] = useState(false);
  const [trashing, setTrashing] = useState(false);
  const [notice, setNotice] = useState<{ count: number; size: number; failed: number } | null>(null);

  useEffect(() => {
    window.cputyAPI?.getSavedStorageMap().then((saved) => saved && setMap((current) => current ?? saved));
  }, []);

  const home = useMemo(() => {
    const personal = map?.categories.find((c) => c.id === 'personal');
    return personal?.paths[0] ?? null;
  }, [map]);

  const runScan = useCallback(async () => {
    setScanning(true);
    setError(null);
    try {
      setMap(await window.cputyAPI.scanStorage());
      setFolderStack([]);
      setSelected(new Map());
      setNotice(null);
    } catch (err) {
      // A cancelled scan keeps the previous map without an error.
      if (!/Scan cancelled/.test(String(err))) setError(String(err));
    } finally {
      setScanning(false);
    }
  }, []);

  const openFolder = useCallback(async (folderPath: string) => {
    setFolderStack((stack) => [...stack, { path: folderPath, folder: null }]);
    try {
      const folder = await window.cputyAPI.listStorageFolder(folderPath);
      setFolderStack((stack) => stack.map((entry) => (entry.path === folderPath ? { ...entry, folder } : entry)));
    } catch {
      setFolderStack((stack) => stack.filter((entry) => entry.path !== folderPath));
    }
  }, []);

  const reveal = (targetPath: string) => window.cputyAPI?.revealInFinder(targetPath);

  const toggle = useCallback((entry: StorageEntry) => {
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(entry.path)) next.delete(entry.path);
      else next.set(entry.path, entry);
      return next;
    });
  }, []);

  // A selected folder already includes anything selected inside it: count it once.
  const selection = useMemo(() => {
    const entries = [...selected.values()];
    return entries.filter((entry) => !entries.some((other) => other !== entry && entry.path.startsWith(`${other.path}/`)));
  }, [selected]);
  const selectedBytes = selection.reduce((total, entry) => total + entry.size, 0);

  const moveToTrash = useCallback(async () => {
    setTrashing(true);
    try {
      const result = await window.cputyAPI.trashStorageItems(selection.map((entry) => entry.path));
      setMap((current) => (current ? applyTrashed(current, result.trashed) : current));
      setFolderStack((stack) => removeFromFolders(stack, result.trashed));
      setSelected(new Map());
      setNotice({
        count: result.trashed.length,
        size: result.trashed.reduce((total, item) => total + item.size, 0),
        failed: result.errors.length,
      });
    } catch (err) {
      setError(String(err));
    } finally {
      setTrashing(false);
      setConfirming(false);
    }
  }, [selection]);
  const Forward = isRTL ? ChevronLeft : ChevronRight;
  const Back = isRTL ? ChevronRight : ChevronLeft;

  const used = map?.usedBytes ?? 0;
  const currentFolder = folderStack.at(-1);

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6 storage-viz">
      <style>{VIZ_STYLE}</style>

      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-sky-500/10 text-sky-500 dark:text-sky-400 shadow-xs">
              <PieChart className="w-5 h-5" />
            </div>
            <span>{text.title}</span>
          </h1>
          <p className="text-xs text-mac-subtext mt-1">{text.subtitle}</p>
        </div>
        <button
          onClick={runScan}
          disabled={scanning}
          className="px-5 py-2.5 rounded-2xl cputy-btn-primary text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-2 btn-solid cursor-pointer shrink-0"
        >
          {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <HardDrive className="w-3.5 h-3.5" />}
          <span>{scanning ? text.scanning : map ? text.rescan : text.scan}</span>
        </button>
      </div>

      {notice && (
        <div role="status" className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-3">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="flex-1">
            {notice.count > 0 && text.trashedNotice(notice.count, formatBytes(notice.size))} {notice.failed > 0 && text.trashErrors(notice.failed)}
          </span>
          <button onClick={() => setNotice(null)} aria-label={text.dismiss} className="p-1 rounded-lg hover:bg-emerald-500/10">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-xs font-semibold text-rose-600 dark:text-rose-300">
          {error}
        </div>
      )}

      {!map && !scanning && (
        <div className="p-10 rounded-3xl cputy-card border border-mac-border text-center space-y-3">
          <PieChart className="w-10 h-10 mx-auto text-sky-500" />
          <h3 className="text-base font-black text-slate-900 dark:text-white">{text.emptyTitle}</h3>
          <p className="text-xs text-mac-subtext max-w-md mx-auto leading-relaxed">{text.emptyBody}</p>
        </div>
      )}

      {map && (
        <>
          {/* Totals and the bar */}
          <div className="p-6 rounded-3xl cputy-card border border-mac-border space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-mac-subtext">{text.used}</p>
                <p className="text-3xl font-black text-slate-900 dark:text-white font-mono" dir="ltr">
                  {formatBytes(map.usedBytes)}{' '}
                  <span className="inline-block text-sm font-bold text-mac-subtext" dir={isRTL ? 'rtl' : 'ltr'}>
                    {text.ofTotal} <bdi dir="ltr">{formatBytes(map.totalBytes)}</bdi>
                  </span>
                </p>
              </div>
              <div className="text-end">
                <p className="text-[11px] font-bold uppercase tracking-wider text-mac-subtext">{text.free}</p>
                <p className="text-xl font-black text-slate-900 dark:text-white font-mono" dir="ltr">
                  {formatBytes(map.freeBytes)}
                </p>
              </div>
            </div>

            <div className="relative" dir="ltr">
              <div
                role="img"
                aria-label={map.categories.map((c) => `${text.categories[c.id].name} ${formatBytes(c.size)}`).join(', ')}
                className="flex h-7 w-full overflow-hidden rounded-[4px]"
                style={{ gap: 2, background: 'var(--series-gap)' }}
                onMouseLeave={() => setHovered(null)}
              >
                {map.categories.map((category) =>
                  category.size > 0 ? (
                    <div
                      key={category.id}
                      onMouseEnter={() => setHovered(category.id)}
                      onClick={() => setExpanded(category.id)}
                      className="h-full cursor-pointer transition-opacity"
                      style={{
                        flexGrow: category.size,
                        flexBasis: 0,
                        minWidth: 2,
                        background: swatchFor(category, used),
                        opacity: hovered && hovered !== category.id ? 0.45 : 1,
                      }}
                    />
                  ) : null
                )}
                <div
                  onMouseEnter={() => setHovered('free')}
                  className="h-full"
                  style={{ flexGrow: map.freeBytes, flexBasis: 0, background: 'var(--series-free)' }}
                />
              </div>
              {hovered && (
                <div className="absolute -top-11 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg whitespace-nowrap pointer-events-none z-10">
                  {hovered === 'free'
                    ? `${text.free}: ${formatBytes(map.freeBytes)}`
                    : (() => {
                        const c = map.categories.find((x) => x.id === hovered)!;
                        return `${text.categories[c.id].name}: ${formatBytes(c.size)} · ${percent(c.size, used)} ${text.ofUsed}`;
                      })()}
                </div>
              )}
            </div>

            <p className="text-[11px] text-mac-subtext">
              {text.lastScan(timeAgo(map.scannedAt, language), Math.round(map.durationMs / 1000))}
            </p>
          </div>

          {/* Folder browser */}
          {currentFolder && (
            <div className="p-5 rounded-3xl cputy-card border border-mac-border space-y-4">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={() => setFolderStack((stack) => stack.slice(0, -1))}
                  className="p-2 rounded-xl hover:bg-slate-500/10 text-slate-700 dark:text-slate-200 shrink-0"
                  aria-label={text.back}
                >
                  <Back className="w-4 h-4" />
                </button>
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate" dir="ltr" title={currentFolder.path}>
                  {displayName({ name: currentFolder.path, path: currentFolder.path, size: 0, isDirectory: true }, home)}
                </p>
                {currentFolder.folder && (
                  <span className="ms-auto text-sm font-black font-mono text-slate-900 dark:text-white shrink-0" dir="ltr">
                    {formatBytes(currentFolder.folder.size)}
                  </span>
                )}
              </div>

              {!currentFolder.folder ? (
                <p className="flex items-center gap-2 text-xs text-mac-subtext">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> {text.loadingFolder}
                </p>
              ) : (
                <>
                  {currentFolder.folder.unreadableDirectories > 0 && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      {text.folderUnreadable(currentFolder.folder.unreadableDirectories)}
                    </p>
                  )}
                  {currentFolder.folder.children.length === 0 ? (
                    <p className="text-xs text-mac-subtext">{text.emptyFolder}</p>
                  ) : (
                    <ItemList
                      items={currentFolder.folder.children}
                      total={currentFolder.folder.size}
                      home={home}
                      text={text}
                      Forward={Forward}
                      onOpen={openFolder}
                      onReveal={reveal}
                      isRTL={isRTL}
                      selected={selected}
                      onToggle={toggle}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* Categories: the table view of the bar */}
          <div className="rounded-3xl cputy-card border border-mac-border divide-y divide-mac-border overflow-hidden">
            {map.categories.map((category) => {
              const name = text.categories[category.id];
              const isOpen = expanded === category.id;
              return (
                <div key={category.id} onMouseEnter={() => setHovered(category.id)} onMouseLeave={() => setHovered(null)}>
                  <div className="p-4 flex items-center gap-4">
                    <span className="w-3 h-3 rounded-[3px] shrink-0" style={{ background: swatchFor(category, used) }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{name.name}</h4>
                        {category.measurement !== 'walked' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full border border-mac-border text-mac-subtext font-semibold">
                            {text.measurement[category.measurement]}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-mac-subtext mt-0.5 leading-relaxed">{name.description}</p>
                      <div className="mt-2 h-1.5 rounded-full bg-slate-500/10 overflow-hidden" dir="ltr">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(0.5, (category.size / Math.max(1, used)) * 100)}%`, background: swatchFor(category, used) }}
                        />
                      </div>
                    </div>
                    <div className="text-end shrink-0 w-24">
                      <p className="text-sm font-black font-mono text-slate-900 dark:text-white" dir="ltr">
                        {formatBytes(category.size)}
                      </p>
                      <p className="text-[11px] text-mac-subtext" dir="ltr">
                        {percent(category.size, used)}
                      </p>
                    </div>
                    {category.topItems.length > 0 ? (
                      <button
                        onClick={() => setExpanded(isOpen ? null : category.id)}
                        aria-expanded={isOpen}
                        aria-label={isOpen ? text.hideItems : text.showItems}
                        title={isOpen ? text.hideItems : text.showItems}
                        className="p-2 rounded-xl hover:bg-slate-500/10 text-slate-600 dark:text-slate-300 shrink-0"
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                    ) : category.id === 'unmeasured' && map.fullDiskAccess === 'denied' ? (
                      <button
                        onClick={() => window.cputyAPI?.openFullDiskAccessSettings()}
                        className="px-3 py-2 rounded-xl text-[11px] font-bold border border-mac-border text-slate-800 dark:text-slate-100 hover:bg-slate-500/10 shrink-0 flex items-center gap-1.5"
                      >
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                        {text.unmeasuredGrant}
                      </button>
                    ) : (
                      <span className="w-8 shrink-0" />
                    )}
                  </div>
                  {isOpen && (
                    <div className="px-4 pb-4 ps-11">
                      <ItemList
                        items={category.topItems}
                        total={category.size}
                        home={home}
                        text={text}
                        Forward={Forward}
                        onOpen={openFolder}
                        onReveal={reveal}
                        isRTL={isRTL}
                        selected={selected}
                        onToggle={toggle}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
      {selection.length > 0 && (
        <div className="sticky bottom-4 z-20 p-3 ps-5 rounded-2xl cputy-card border border-mac-border shadow-xl flex items-center gap-3 backdrop-blur-xl">
          <span className="text-xs font-bold text-slate-900 dark:text-white flex-1">
            {text.selectedSummary(selection.length, formatBytes(selectedBytes))}
          </span>
          <button onClick={() => setSelected(new Map())} className="px-3 py-2 rounded-xl text-xs font-semibold text-mac-subtext hover:bg-slate-500/10">
            {text.clearSelection}
          </button>
          <button
            onClick={() => setConfirming(true)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-500 hover:bg-rose-600 text-white flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {text.moveToTrash}
          </button>
        </div>
      )}

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="storage-trash-title">
          <div className="w-full max-w-md p-6 rounded-3xl cputy-card border border-mac-border shadow-2xl space-y-4 bg-mac-card">
            <h3 id="storage-trash-title" className="text-base font-black text-slate-900 dark:text-white">{text.confirmTitle}</h3>
            <ul className="space-y-1 max-h-48 overflow-y-auto">
              {selection.slice(0, 8).map((entry) => (
                <li key={entry.path} className="flex items-center gap-3 text-xs">
                  <span className="flex-1 truncate font-semibold text-slate-800 dark:text-slate-100" dir="ltr" title={entry.path}>
                    {home && entry.path.startsWith(home) ? `~${entry.path.slice(home.length)}` : entry.path}
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0" dir="ltr">{formatBytes(entry.size)}</span>
                </li>
              ))}
              {selection.length > 8 && <li className="text-xs text-mac-subtext">{text.andMore(selection.length - 8)}</li>}
            </ul>
            <p className="text-[11px] text-mac-subtext leading-relaxed">{text.confirmBody}</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirming(false)} disabled={trashing} className="px-4 py-2 rounded-xl text-xs font-semibold border border-mac-border text-slate-800 dark:text-slate-100 hover:bg-slate-500/10">
                {text.cancel}
              </button>
              <button
                onClick={moveToTrash}
                disabled={trashing}
                autoFocus
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white flex items-center gap-2"
              >
                {trashing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                {trashing ? text.movingToTrash : `${text.moveToTrash} (${formatBytes(selectedBytes)})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ItemListProps {
  items: StorageEntry[];
  total: number;
  home: string | null;
  text: (typeof STORAGE_MAP_TEXT)['en'];
  Forward: React.ComponentType<{ className?: string }>;
  onOpen: (path: string) => void;
  onReveal: (path: string) => void;
  isRTL: boolean;
  selected: Map<string, StorageEntry>;
  onToggle: (entry: StorageEntry) => void;
}

/** Items of a category or folder, with a bar relative to their parent's total. */
const ItemList: React.FC<ItemListProps> = ({ items, total, home, text, Forward, onOpen, onReveal, isRTL, selected, onToggle }) => (
  <ul className="space-y-1">
    {items.map((item) => (
      <li key={item.path} className={`group flex items-center gap-3 p-2 rounded-xl hover:bg-slate-500/5 ${selected.has(item.path) ? 'bg-rose-500/5' : ''}`}>
        {item.trashable ? (
          <input
            type="checkbox"
            checked={selected.has(item.path)}
            onChange={() => onToggle(item)}
            aria-label={text.select(item.name)}
            className="w-3.5 h-3.5 shrink-0 accent-rose-500 cursor-pointer"
          />
        ) : (
          <span className="w-3.5 shrink-0" />
        )}
        <FolderOpen className={`w-4 h-4 shrink-0 ${item.isDirectory ? 'text-sky-500' : 'text-mac-subtext opacity-40'}`} />
        <div className="min-w-0 flex-1">
          <p className={`text-xs font-semibold text-slate-800 dark:text-slate-100 truncate ${isRTL ? 'text-right' : ''}`} dir="ltr" title={item.path}>
            {displayName(item, home)}
          </p>
          <div className="mt-1 h-1 rounded-full bg-slate-500/10 overflow-hidden" dir="ltr">
            <div className="h-full rounded-full bg-sky-500/70" style={{ width: `${Math.max(0.5, (item.size / Math.max(1, total)) * 100)}%` }} />
          </div>
        </div>
        <span className="text-xs font-bold font-mono text-slate-900 dark:text-white w-20 text-end shrink-0" dir="ltr">
          {formatBytes(item.size)}
        </span>
        <button
          onClick={() => onReveal(item.path)}
          title={text.reveal}
          aria-label={`${text.reveal} ${item.name}`}
          className="p-1.5 rounded-lg hover:bg-slate-500/10 text-mac-subtext opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
        {item.isDirectory ? (
          <button
            onClick={() => onOpen(item.path)}
            title={text.openFolder}
            aria-label={`${text.openFolder} ${item.name}`}
            className="p-1.5 rounded-lg hover:bg-slate-500/10 text-slate-600 dark:text-slate-300 shrink-0"
          >
            <Forward className="w-4 h-4" />
          </button>
        ) : (
          <span className="w-7 shrink-0" />
        )}
      </li>
    ))}
  </ul>
);
