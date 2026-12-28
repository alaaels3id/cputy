import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { ScanProgressSummary } from '../hooks/useScanProgress';
import { Button } from '../ui';

interface ScanProgressBarProps {
  progress: ScanProgressSummary;
  /** Stops the running scans; they keep their previous results. */
  onCancel: () => void;
}

/** Overall progress of the scans that are running, with what is being scanned right now. */
export const ScanProgressBar: React.FC<ScanProgressBarProps> = ({ progress, onCancel }) => {
  const { text: { cleaning: text } } = useLanguage();
  const [cancelling, setCancelling] = useState(false);
  const isActive = progress.activeScans.length > 0;

  // Re-enable the button for the next batch of scans.
  useEffect(() => {
    if (!isActive) setCancelling(false);
  }, [isActive]);

  if (!isActive) return null;

  const percent = progress.fraction === null ? null : Math.round(progress.fraction * 100);

  return (
    <div className="sticky top-0 z-20 px-8 pb-4">
      <div className="mx-auto flex max-w-7xl items-center gap-4 rounded-md border border-ui-line bg-ui-panel px-4 py-1 text-sm">
        <span className="shrink-0 font-ui-semibold">{text.scanning}</span>
        <div
          role="progressbar"
          aria-label={text.scanning}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? undefined}
          className="h-2 w-40 shrink-0 overflow-hidden rounded-xs bg-ui-selected"
        >
          <div className="h-full bg-ui-disk-3 transition-[width] duration-300" style={{ width: `${percent ?? 0}%` }} />
        </div>
        <span className="w-10 shrink-0"><bdi dir="ltr">{percent === null ? '…' : `${percent}%`}</bdi></span>
        <span className="min-w-0 flex-1 truncate text-ui-muted" title={progress.currentItem}><bdi>{progress.currentItem}</bdi></span>
        <Button
          variant="link"
          disabled={cancelling}
          onClick={() => {
            setCancelling(true);
            onCancel();
          }}
        >
          {text.cancel}
        </Button>
      </div>
    </div>
  );
};
