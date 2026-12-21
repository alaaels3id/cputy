import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface FullDiskAccessNoticeProps {
  onOpenSettings: () => void;
  onDismiss: () => void;
}

/**
 * Explains that, without Full Disk Access, macOS hides some folders from scans, so the sizes
 * shown are lower than the real ones.
 */
export const FullDiskAccessNotice: React.FC<FullDiskAccessNoticeProps> = ({ onOpenSettings, onDismiss }) => {
  const { t } = useLanguage();

  return (
    <div className="px-8 pt-6">
      <div role="note" className="max-w-5xl mx-auto p-4 rounded-3xl border bg-amber-500/10 border-amber-500/30 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="p-2.5 rounded-2xl shrink-0 bg-amber-500/20 text-amber-500 dark:text-amber-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">{t('fullDiskAccessTitle')}</h4>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5 leading-relaxed">
                {t('fullDiskAccessBody')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onDismiss}
              className="px-4 py-2 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-500/10 transition-colors"
            >
              {t('fullDiskAccessNotNow')}
            </button>
            <button
              onClick={onOpenSettings}
              className="px-4 py-2 rounded-2xl text-xs font-black bg-amber-500 text-white hover:bg-amber-600 transition-colors"
            >
              {t('fullDiskAccessOpenSettings')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
