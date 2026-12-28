import React from 'react';
import { FolderOpen } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { IconButton } from '../ui';

/** Shows a file or folder in Finder or File Explorer. */
export const RevealButton: React.FC<{ path: string }> = ({ path }) => {
  const { t } = useLanguage();
  return (
    <IconButton label={t('revealInFinder')} onClick={() => window.cputyAPI?.revealInFinder(path)}>
      <FolderOpen className="size-4" />
    </IconButton>
  );
};
