import React from 'react';
import { clsx } from 'clsx';
import {
  Activity,
  Cloud,
  Code2,
  Copy,
  Gauge,
  Globe,
  Image,
  Package,
  PieChart,
  ScanSearch,
  Settings,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { ScanCategory } from '../types';
import { ByteSize } from '../ui';
import type { DiskUsage } from '../utils/diskSegments';

interface SidebarProps {
  current: ScanCategory;
  onSelect: (category: ScanCategory) => void;
  disk: DiskUsage;
  diskName: string;
  /** Space each screen can free. `smart` is their total. */
  reclaimable: Partial<Record<ScanCategory, number>>;
}

interface NavItem {
  id: ScanCategory;
  label: string;
  icon: LucideIcon;
}

export const Sidebar: React.FC<SidebarProps> = ({ current, onSelect, disk, diskName, reclaimable }) => {
  const { t, dir, text: { cleaning: text, storageMap } } = useLanguage();

  const sections: Array<{ header?: string; items: NavItem[] }> = [
    { items: [{ id: 'smart', label: t('smartScan'), icon: ScanSearch }] },
    {
      header: t('sectionCleanup'),
      items: [
        { id: 'system', label: t('systemJunk'), icon: Trash2 },
        { id: 'developer', label: t('developerJunk'), icon: Code2 },
      ],
    },
    { header: t('sectionProtection'), items: [{ id: 'browsers', label: t('browsersPrivacy'), icon: Globe }] },
    {
      header: t('sectionSpeed'),
      items: [
        { id: 'monitor', label: t('systemHealth'), icon: Activity },
        { id: 'speed_test', label: t('speedTest'), icon: Gauge },
      ],
    },
    {
      header: t('sectionFiles'),
      items: [
        { id: 'storage', label: storageMap.navLabel, icon: PieChart },
        { id: 'large_files', label: t('cloudLarge'), icon: Cloud },
        { id: 'photos', label: t('photosMedia'), icon: Image },
        { id: 'duplicates', label: t('duplicateFinder'), icon: Copy },
      ],
    },
    { header: t('sectionApplications'), items: [{ id: 'uninstaller', label: t('appUninstaller'), icon: Package }] },
  ];

  const renderItem = ({ id, label, icon: Icon }: NavItem) => {
    const isCurrent = id === current;
    const bytes = reclaimable[id] ?? 0;
    return (
      <button
        key={id}
        type="button"
        aria-current={isCurrent ? 'page' : undefined}
        onClick={() => onSelect(id)}
        className={clsx(
          'flex h-8.5 w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm',
          'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ui-focus',
          isCurrent ? 'bg-ui-side-active font-ui-bold text-ui-side-on-active' : 'font-ui-medium text-ui-side-ink hover:bg-ui-side-line'
        )}
      >
        <Icon aria-hidden="true" className="size-4.25 shrink-0" strokeWidth={1.9} />
        <span className="min-w-0 flex-1 truncate text-start">{label}</span>
        {bytes > 0 && (
          <ByteSize bytes={bytes} className={clsx('text-xs font-ui-medium', !isCurrent && 'text-ui-side-muted')} />
        )}
      </button>
    );
  };

  const share = (bytes: number) => `${disk.totalBytes > 0 ? (bytes / disk.totalBytes) * 100 : 0}%`;
  const reclaimBytes = Math.min(disk.usedBytes, reclaimable.smart ?? 0);

  return (
    <aside dir={dir} className="flex h-screen w-64 shrink-0 flex-col bg-ui-side px-3 pb-3 font-ui-regular! text-ui-side-ink">
      {/* The window's traffic lights sit over this space on macOS. */}
      <div className="titlebar-drag-region px-2.5 pt-11 pb-2.5">
        <strong className="text-lg font-ui-bold"><bdi>{t('appName')}</bdi></strong>
      </div>
      <nav aria-label={text.sections} className="flex min-h-0 flex-1 flex-col gap-0.75 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.items[0].id} className="flex flex-col gap-px">
            {section.header && <div className="px-2.5 pt-2 pb-0.5 text-xs text-ui-side-muted">{section.header}</div>}
            {section.items.map(renderItem)}
          </div>
        ))}
      </nav>
      {disk.totalBytes > 0 && (
        <div className="mt-2 flex flex-col gap-1.75 border-t border-ui-side-line px-2.5 pt-3 pb-2 text-xs">
          <div className="flex justify-between gap-2">
            <bdi className="truncate font-ui-semibold">{diskName}</bdi>
            <span className="text-ui-side-muted">
              <ByteSize bytes={disk.totalBytes - disk.usedBytes} /> {text.free}
            </span>
          </div>
          <div
            role="img"
            aria-label={text.diskUsed(Math.round((disk.usedBytes / disk.totalBytes) * 100))}
            className="flex h-2.5 overflow-hidden rounded-[3px] bg-ui-side-line"
          >
            <div className="bg-ui-side-disk" style={{ width: share(disk.usedBytes - reclaimBytes) }} />
            <div className="bg-ui-reclaim" style={{ width: share(reclaimBytes) }} />
          </div>
        </div>
      )}
      {renderItem({ id: 'settings', label: t('preferencesLogs'), icon: Settings })}
    </aside>
  );
};
