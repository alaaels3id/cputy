import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ScanProgressSummary } from '../hooks/useScanProgress';

interface ScanProgressBarProps {
  progress: ScanProgressSummary;
  /** Stops the running scans; they keep their previous results. */
  onCancel?: () => void;
}

/**
 * Overall progress of the scans that are running, with what is being scanned right now.
 */
export const ScanProgressBar: React.FC<ScanProgressBarProps> = ({ progress, onCancel }) => {
  const { t } = useLanguage();
  const [cancelling, setCancelling] = useState(false);
  const isActive = progress.activeScans.length > 0;

  // Re-enable the button for the next batch of scans.
  useEffect(() => {
    if (!isActive) setCancelling(false);
  }, [isActive]);

  if (!isActive) return null;

  const percent = progress.fraction === null ? null : Math.round(progress.fraction * 100);

  return (
    <div className="sticky top-0 z-20 px-8 pt-4">
      <div
        role="progressbar"
        aria-label={t('scanningSystem')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        className="max-w-5xl mx-auto p-3 rounded-2xl border border-mac-border bg-white/70 dark:bg-black/40 backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 shrink-0">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            {t('scanningSystem')}
          </span>
          <span className="truncate text-mac-subtext font-mono text-[11px]" title={progress.currentItem}>
            {progress.currentItem}
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <span className="font-mono font-black text-slate-800 dark:text-slate-100">
              {percent === null ? '…' : `${percent}%`}
            </span>
            {onCancel && (
              <button
                onClick={() => {
                  setCancelling(true);
                  onCancel();
                }}
                disabled={cancelling}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50 disabled:cursor-default"
              >
                <X className="w-3 h-3" />
                {t('cancelBtn')}
              </button>
            )}
          </span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full bg-emerald-500 transition-[width] duration-300 ${percent === null ? 'w-1/3 animate-pulse' : ''}`}
            style={percent === null ? undefined : { width: `${percent}%` }}
          />
        </div>
      </div>
    </div>
  );
};
