import React, { useState } from 'react';
import { clsx } from 'clsx';
import { RevealButton } from '../components/RevealButton';
import { useLanguage } from '../context/LanguageContext';
import type { InstalledApp } from '../types';
import {
  ActionBar,
  Button,
  ByteSize,
  DiskBar,
  DISK_TONES,
  EmptyState,
  FOCUS_RING,
  INPUT_ACCENT,
  Page,
  PageHeader,
  SearchInput,
} from '../ui';
import { formatPath } from '../utils/formatters';
import { withIds } from '../utils/selection';

interface UninstallerViewProps {
  apps: InstalledApp[];
  isScanning: boolean;
  isCleaning: boolean;
  onUninstall: (selection: { app: InstalledApp; paths: string[] }[]) => void;
  onRescan: () => void;
}

const TONES = ['disk-1', 'disk-2', 'disk-3', 'disk-4', 'disk-5', 'disk-6'] as const;
const toneAt = (index: number) => TONES[Math.min(index, TONES.length - 1)];

const withPaths = (app: InstalledApp) => ({ app, paths: [app.appPath, ...app.associatedFiles.map((file) => file.path)] });

/** Installed apps, and everything the chosen one keeps on the disk. */
export const UninstallerView: React.FC<UninstallerViewProps> = ({ apps, isScanning, isCleaning, onUninstall, onRescan }) => {
  const { t, text: { screens: { uninstaller: text }, cleaning } } = useLanguage();
  const [openId, setOpenId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');

  const search = query.trim().toLowerCase();
  const visible = apps.filter((app) => app.name.toLowerCase().includes(search) || app.bundleId?.toLowerCase().includes(search));
  const open = visible.find((app) => app.id === openId) ?? visible[0];
  // Only apps on screen count, so a search can never hide something about to be removed.
  const selected = visible.filter((app) => selectedIds.has(app.id));
  const isBusy = isScanning || isCleaning;

  const parts = open
    ? [
        { path: open.appPath, name: text.parts.app, size: open.appSize },
        ...open.associatedFiles.map((file) => ({ path: file.path, name: text.parts[file.type], size: file.size })),
      ].sort((a, b) => b.size - a.size)
    : [];

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1">
        <Page>
          <PageHeader
            title={t('appUninstaller')}
            description={text.description}
            actions={
              <Button variant="secondary" disabled={isBusy} onClick={onRescan}>
                {isScanning ? cleaning.scanning : cleaning.scanAgain}
              </Button>
            }
          />
          {apps.length === 0 ? (
            <EmptyState title={isScanning ? text.scanning : text.none} />
          ) : (
            <div className="flex items-start gap-7">
              <section aria-label={text.list} className="flex w-80 shrink-0 flex-col gap-3">
                <SearchInput label={text.search} value={query} onChange={setQuery} />
                {visible.length === 0 && <p className="text-[15px] text-ui-muted">{text.noMatches}</p>}
                <ul>
                  {visible.map((app) => (
                    <li key={app.id} className={clsx('flex items-center gap-3 border-t border-ui-line ps-3', app === open && 'bg-ui-selected')}>
                      <input
                        type="checkbox"
                        aria-label={text.select(app.name)}
                        checked={selectedIds.has(app.id)}
                        onChange={(event) => setSelectedIds(withIds(selectedIds, [app.id], event.target.checked))}
                        className={clsx('size-5 shrink-0', INPUT_ACCENT, FOCUS_RING)}
                      />
                      <button
                        type="button"
                        aria-pressed={app === open}
                        onClick={() => setOpenId(app.id)}
                        className={clsx('flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 pe-3 text-start', FOCUS_RING)}
                      >
                        <span className="min-w-0 flex-1 truncate text-base font-ui-semibold"><bdi>{app.name}</bdi></span>
                        <ByteSize bytes={app.totalSize} className="text-[15px] font-ui-semibold" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              {open && (
                <section className="sticky top-1 flex min-w-0 flex-1 flex-col gap-5 rounded-lg border border-ui-line bg-ui-panel p-7">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[28px] leading-snug font-ui-bold wrap-anywhere"><bdi>{open.name}</bdi></h2>
                      <p className="text-sm text-ui-muted">
                        {[open.version && text.version(`\u2066${open.version}\u2069`), open.publisher].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <ByteSize bytes={open.totalSize} className="text-[28px] font-ui-bold text-ui-reclaim-text" />
                  </div>
                  <DiskBar
                    totalBytes={open.totalSize}
                    label={text.partsLabel(open.name)}
                    segments={parts.map((part, index) => ({ id: part.path, label: part.name, bytes: part.size, tone: toneAt(index) }))}
                  />
                  <ul>
                    {parts.map((part, index) => (
                      <li key={part.path} className="flex min-h-14 items-center gap-3 border-t border-ui-line py-1.5">
                        <span aria-hidden="true" className={clsx('size-3.5 shrink-0 rounded-xs', DISK_TONES[toneAt(index)])} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-ui-semibold">{part.name}</span>
                          <span className="block text-[13px] text-ui-muted wrap-anywhere"><bdi dir="ltr">{formatPath(part.path)}</bdi></span>
                        </span>
                        <RevealButton path={part.path} />
                        <ByteSize bytes={part.size} className="min-w-18 text-end text-[15px] font-ui-semibold" />
                      </li>
                    ))}
                  </ul>
                  {selected.length === 0 && (
                    <div className="flex justify-end">
                      <Button size="lg" disabled={isBusy} onClick={() => onUninstall([withPaths(open)])}>
                        {isCleaning ? cleaning.cleaning : text.remove}
                      </Button>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </Page>
      </div>
      {selected.length > 0 && (
        <ActionBar
          summary={
            <>
              {text.selected(selected.length)}{' '}
              <ByteSize bytes={selected.reduce((sum, app) => sum + app.totalSize, 0)} className="text-ui-reclaim-text" />
            </>
          }
        >
          <Button variant="link" onClick={() => setSelectedIds(new Set())}>{text.clear}</Button>
          <Button size="lg" disabled={isBusy} onClick={() => onUninstall(selected.map(withPaths))}>
            {isCleaning ? cleaning.cleaning : selected.length === 1 ? text.remove : text.removeSelected(selected.length)}
          </Button>
        </ActionBar>
      )}
    </div>
  );
};
