import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { ActionBar, Button, ByteSize, DiskBar, PageHeader, RadioOptions } from '../ui';
import type { DiskUsage } from '../utils/diskSegments';
import { totalSize } from '../utils/selection';

export type CleanMode = 'trash' | 'permanent';

/** What every cleaning screen gets from the app. */
export interface CleanScreenContext {
  disk: DiskUsage;
  isScanning: boolean;
  isCleaning: boolean;
  onClean: (items: Selectable[], mode: CleanMode) => void;
}

export interface Selectable {
  path: string;
  size: number;
}

interface CleanScreenProps extends CleanScreenContext {
  title: string;
  description: string;
  /** Everything on the screen that can be selected. */
  available: Selectable[];
  selected: Selectable[];
  onSelectAll: (selected: boolean) => void;
  /** The button that finds the items again. */
  scanButton: React.ReactNode;
  children: React.ReactNode;
}

/** The layout shared by every screen that lists things to remove. */
export const CleanScreen: React.FC<CleanScreenProps> = ({
  disk,
  isScanning,
  isCleaning,
  onClean,
  title,
  description,
  available,
  selected,
  onSelectAll,
  scanButton,
  children,
}) => {
  const { text: { cleaning: text } } = useLanguage();
  const [mode, setMode] = useState<CleanMode>('trash');

  const availableBytes = totalSize(available);
  const selectedBytes = totalSize(selected);
  const allSelected = available.length > 0 && selected.length === available.length;
  const modes = [
    { value: 'trash', label: text.toTrash },
    { value: 'permanent', label: text.permanently },
  ] as const;

  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-8 pt-1 pb-7">
        <PageHeader
          title={title}
          description={description}
          actions={
            <>
              {available.length > 0 && (
                <Button variant="link" onClick={() => onSelectAll(!allSelected)}>
                  {allSelected ? text.selectNone : text.selectAll}
                </Button>
              )}
              {scanButton}
            </>
          }
        />
        {available.length > 0 && (
          <DiskBar
            totalBytes={disk.totalBytes}
            label={`${text.selected}: ${selected.length} / ${available.length}`}
            segments={[
              { id: 'used', label: text.used, bytes: Math.max(0, disk.usedBytes - availableBytes), tone: 'disk-4' },
              { id: 'idle', label: text.notSelected, bytes: availableBytes - selectedBytes, tone: 'reclaim-idle' },
              { id: 'selected', label: text.selected, bytes: selectedBytes, tone: 'reclaim' },
            ]}
          />
        )}
        {children}
      </div>
      {available.length > 0 && (
        <ActionBar
          summary={<>{text.selected} <ByteSize bytes={selectedBytes} className="text-ui-reclaim-text" /></>}
          note={mode === 'permanent' ? text.permanentHint : text.trashHint}
        >
          <RadioOptions layout="inline" label={text.howToRemove} options={modes} value={mode} onChange={setMode} />
          <Button
            size="lg"
            className="min-w-38"
            disabled={selected.length === 0 || isScanning || isCleaning}
            onClick={() => onClean(selected, mode)}
          >
            {isCleaning ? text.cleaning : selected.length === 0 ? text.chooseFirst : mode === 'permanent' ? text.permanently : text.toTrash}
          </Button>
        </ActionBar>
      )}
    </div>
  );
};
