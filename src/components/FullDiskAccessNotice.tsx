import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../ui';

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
    <div className="px-8 pb-4">
      <div role="note" className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 rounded-md border border-ui-muted bg-ui-panel px-4 py-3">
        <div className="min-w-72 flex-1">
          <div className="text-base font-ui-bold">{t('fullDiskAccessTitle')}</div>
          <p className="text-sm text-ui-muted">{t('fullDiskAccessBody')}</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onOpenSettings}>{t('fullDiskAccessOpenSettings')}</Button>
          <Button variant="link" onClick={onDismiss}>{t('fullDiskAccessNotNow')}</Button>
        </div>
      </div>
    </div>
  );
};
