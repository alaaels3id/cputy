import React, { useState } from 'react';
import { CleanScreen, type CleanScreenContext } from '../components/CleanScreen';
import { RevealButton } from '../components/RevealButton';
import { useLanguage } from '../context/LanguageContext';
import type { ScanResult } from '../types';
import { Button, CheckRow, EmptyState, FOCUS_RING, HEADING_COLOR, SegmentedControl } from '../ui';
import { formatPath, formatRelativeTime } from '../utils/formatters';
import { withIds } from '../utils/selection';

const MB = 1024 * 1024;
const SIZES = [
  { value: '50', label: '50 MB' },
  { value: '100', label: '100 MB' },
  { value: '500', label: '500 MB' },
  { value: '1024', label: '1 GB' },
] as const;

interface LargeFilesViewProps extends CleanScreenContext {
  largeFiles: ScanResult | null;
  cloud: ScanResult | null;
  onRescan: () => void;
}

function folderOf(filePath: string, name: string): string {
  return formatPath(filePath.slice(0, -name.length - 1));
}

/** The user's own large files. Mount it anew for each scan. */
export const LargeFilesView: React.FC<LargeFilesViewProps> = ({ largeFiles, cloud, onRescan, ...context }) => {
  const { t, language, text: { cleaning: text } } = useLanguage();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [minimum, setMinimum] = useState<(typeof SIZES)[number]['value']>('50');
  const [query, setQuery] = useState('');

  const files = largeFiles?.items ?? [];
  const cloudItems = cloud?.items ?? [];
  const search = query.trim().toLowerCase();
  const visible = files.filter((file) => file.size >= Number(minimum) * MB && file.path.toLowerCase().includes(search));

  return (
    <CleanScreen
      {...context}
      title={t('cloudLarge')}
      description={text.largeDescription}
      // Only files on screen count, so a filter can never hide something about to be removed.
      available={visible}
      selected={visible.filter((file) => selectedIds.has(file.id))}
      onSelectAll={(selected) => setSelectedIds((current) => withIds(current, visible.map((file) => file.id), selected))}
      scanButton={
        <Button variant="secondary" disabled={context.isScanning || context.isCleaning} onClick={onRescan}>
          {context.isScanning ? text.scanning : text.scanAgain}
        </Button>
      }
    >
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className={`text-[17px] font-ui-bold ${HEADING_COLOR}`}>{text.largeFiles}</h2>
          {files.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={t('searchFilesPlaceholder')}
                placeholder={t('searchFilesPlaceholder')}
                className={`h-11 w-56 rounded-md border border-ui-muted bg-ui-panel px-3.5 text-[15px] placeholder:text-ui-muted! ${FOCUS_RING}`}
              />
              <SegmentedControl label={text.minimumSize} options={SIZES} value={minimum} onChange={setMinimum} />
            </div>
          )}
        </div>
        {visible.length === 0 ? (
          <EmptyState
            title={context.isScanning ? text.scanning : files.length > 0 ? text.noMatches : largeFiles ? text.nothingFound : text.notScanned}
            hint={files.length > 0 ? t('largeFilesEmptyDesc') : undefined}
          />
        ) : (
          <ul>
            {visible.map((file) => {
              const folder = `\u2066${folderOf(file.path, file.name)}\u2069`;
              return (
                <li key={file.id}>
                  <CheckRow
                    name={file.name}
                    note={file.lastModified ? text.modified(folder, formatRelativeTime(file.lastModified, language)) : folder}
                    hint={formatPath(file.path)}
                    bytes={file.size}
                    checked={selectedIds.has(file.id)}
                    onChange={(selected) => setSelectedIds((current) => withIds(current, [file.id], selected))}
                    actions={<RevealButton path={file.path} />}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {cloudItems.length > 0 && (
        <section>
          <h2 className={`mb-2 text-[17px] font-ui-bold ${HEADING_COLOR}`}>{text.cloudCopies}</h2>
          <ul>
            {cloudItems.map((item) => (
              <li key={item.id}>
                <CheckRow
                  name={item.name}
                  note={text.cloudKept}
                  hint={formatPath(item.path)}
                  bytes={item.size}
                  checked={false}
                  actions={<RevealButton path={item.path} />}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </CleanScreen>
  );
};
