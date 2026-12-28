import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { CleanScreen, type CleanScreenContext } from '../components/CleanScreen';
import { RevealButton } from '../components/RevealButton';
import { useLanguage } from '../context/LanguageContext';
import type { TextKey } from '../i18n';
import type { CleanableItem, ScanResult } from '../types';
import { Button, CheckRow, EmptyState, IconButton } from '../ui';
import { formatPath } from '../utils/formatters';
import { defaultItems, itemsInside, withIds } from '../utils/selection';

export type JunkCategory = 'system' | 'developer' | 'browsers' | 'photos';

const TITLES: Record<JunkCategory, TextKey> = {
  system: 'systemJunk',
  developer: 'developerJunk',
  browsers: 'browsersPrivacy',
  photos: 'photosMedia',
};

interface JunkViewProps extends CleanScreenContext {
  category: JunkCategory;
  result: ScanResult | null;
  onRescan: () => void;
}

/**
 * Caches and leftovers of one kind. Mount it anew for each scan, so the selection starts from what
 * that scan found; a clean only shortens the lists and keeps the user's choices.
 */
export const JunkView: React.FC<JunkViewProps> = ({ category, result, onRescan, ...context }) => {
  const { t, text: { cleaning: text } } = useLanguage();
  const [selectedIds, setSelectedIds] = useState(() => new Set(defaultItems(result).map((item) => item.id)));
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());

  const items = result?.items ?? [];
  const available = items.flatMap(itemsInside);
  const select = (changed: CleanableItem[], selected: boolean) =>
    setSelectedIds((current) => withIds(current, changed.map((item) => item.id), selected));

  return (
    <CleanScreen
      {...context}
      title={t(TITLES[category])}
      description={text[`${category}Description`]}
      available={available}
      selected={available.filter((item) => selectedIds.has(item.id))}
      onSelectAll={(selected) => select(available, selected)}
      scanButton={
        <Button variant="secondary" disabled={context.isScanning || context.isCleaning} onClick={onRescan}>
          {context.isScanning ? text.scanning : text.scanAgain}
        </Button>
      }
    >
      {items.length === 0 ? (
        <EmptyState
          title={context.isScanning ? text.scanning : result ? text.nothingFound : text.notScanned}
          hint={result && !context.isScanning ? t(`${category}EmptyDesc`) : undefined}
        />
      ) : (
        <ul>
          {items.map((item) => {
            // Items the interface has no text for keep the scanner's own.
            const known = (text.items as Record<string, { name: string; note: string } | undefined>)[item.id];
            const name = known?.name ?? item.name;
            const inside = itemsInside(item);
            const selectedCount = inside.filter((sub) => selectedIds.has(sub.id)).length;
            const isGroup = inside[0] !== item;
            const isExpanded = expandedIds.has(item.id);
            return (
              <li key={item.id}>
                <CheckRow
                  name={name}
                  note={known?.note ?? item.description}
                  hint={formatPath(item.path)}
                  bytes={item.size}
                  checked={selectedCount === inside.length}
                  partial={selectedCount > 0 && selectedCount < inside.length}
                  onChange={(selected) => select(inside, selected)}
                  actions={
                    isGroup ? (
                      <IconButton
                        label={isExpanded ? text.hideItems(name) : text.showItems(name)}
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedIds((current) => withIds(current, [item.id], !isExpanded))}
                      >
                        <ChevronDown className={isExpanded ? 'size-4.5 rotate-180' : 'size-4.5'} />
                      </IconButton>
                    ) : (
                      <RevealButton path={item.path} />
                    )
                  }
                />
                {isGroup && isExpanded && (
                  <ul>
                    {inside.map((sub) => (
                      <li key={sub.id}>
                        <CheckRow
                          nested
                          name={sub.name}
                          hint={formatPath(sub.path)}
                          bytes={sub.size}
                          checked={selectedIds.has(sub.id)}
                          onChange={(selected) => select([sub], selected)}
                          actions={<RevealButton path={sub.path} />}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </CleanScreen>
  );
};
