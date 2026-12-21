import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, X, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatBytes } from '../utils/formatters';

export interface CleanSummary {
  freedBytes: number;
  cleanedCount: number;
  errors: string[];
  notes?: string[];
}

interface CleanResultBannerProps {
  summary: CleanSummary;
  onDismiss: () => void;
}

const MAX_VISIBLE_ERRORS = 5;

const TONES = {
  success: {
    box: 'bg-emerald-500/10 border-emerald-500/30',
    icon: 'bg-emerald-500/20 text-emerald-500 dark:text-emerald-400',
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
  partial: {
    box: 'bg-amber-500/10 border-amber-500/30',
    icon: 'bg-amber-500/20 text-amber-500 dark:text-amber-400',
    accent: 'text-amber-600 dark:text-amber-400',
  },
  failed: {
    box: 'bg-rose-500/10 border-rose-500/30',
    icon: 'bg-rose-500/20 text-rose-500 dark:text-rose-400',
    accent: 'text-rose-600 dark:text-rose-400',
  },
} as const;

/**
 * Reports the outcome of the last clean: what was actually freed and which items failed.
 */
export const CleanResultBanner: React.FC<CleanResultBannerProps> = ({ summary, onDismiss }) => {
  const { t } = useLanguage();
  const [showErrors, setShowErrors] = useState(false);

  const hasErrors = summary.errors.length > 0;
  const outcome = !hasErrors ? 'success' : summary.cleanedCount > 0 ? 'partial' : 'failed';
  const tone = TONES[outcome];
  const Icon = outcome === 'success' ? CheckCircle2 : outcome === 'partial' ? AlertTriangle : XCircle;
  const title = outcome === 'success' ? t('cleaningSuccess') : outcome === 'partial' ? t('cleaningPartial') : t('cleaningFailed');

  const visibleErrors = summary.errors.slice(0, MAX_VISIBLE_ERRORS);
  const hiddenErrorCount = summary.errors.length - visibleErrors.length;

  return (
    // Sticky so the result stays visible even when the clean was started further down the page.
    <div className="sticky top-0 z-20 px-8 pt-6">
      <div role="status" className={`max-w-5xl mx-auto p-4 rounded-3xl border backdrop-blur-md animate-fade-in ${tone.box}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`p-2.5 rounded-2xl shrink-0 ${tone.icon}`}>
              <Icon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">{title}</h4>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5 flex flex-wrap gap-x-3">
                <span>
                  {summary.cleanedCount} {t('cleanedItemsLabel')}
                </span>
                <span>
                  {t('freedSpaceLabel')}: <span className={`font-mono font-black ${tone.accent}`}>{formatBytes(summary.freedBytes)}</span>
                </span>
              </p>
              {summary.notes?.map((note) => (
                <p key={note} className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                  {note}
                </p>
              ))}
            </div>
          </div>
          <button
            onClick={onDismiss}
            aria-label={t('dismiss')}
            title={t('dismiss')}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {hasErrors && (
          <div className="mt-3">
            <button
              onClick={() => setShowErrors((v) => !v)}
              aria-expanded={showErrors}
              className={`text-xs font-bold flex items-center gap-1 cursor-pointer ${tone.accent}`}
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showErrors ? 'rotate-180' : ''}`} />
              {t('cleanErrorsLabel')} ({summary.errors.length})
            </button>
            {showErrors && (
              <ul className="mt-2 space-y-1 text-[11px] font-mono text-slate-600 dark:text-slate-300 select-text">
                {visibleErrors.map((error, idx) => (
                  <li key={idx} className="break-all">{error}</li>
                ))}
                {hiddenErrorCount > 0 && <li>+{hiddenErrorCount}</li>}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
