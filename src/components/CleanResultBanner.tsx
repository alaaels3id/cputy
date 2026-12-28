import React, { useState } from 'react';
import { CheckCircle2, TriangleAlert, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { CleanResult } from '../types';
import { Button, IconButton } from '../ui';
import { formatBytes } from '../utils/formatters';

export type CleanSummary = Pick<CleanResult, 'freedBytes' | 'trashedBytes' | 'errors' | 'notes'> & { cleanedCount: number };

interface CleanResultBannerProps {
  summary: CleanSummary;
  onDismiss: () => void;
}

const MAX_VISIBLE_ERRORS = 5;
const size = (bytes: number) => `\u2066${formatBytes(bytes)}\u2069`;

/** What the last clean did: space that is free now, apart from space still held by the Trash. */
export const CleanResultBanner: React.FC<CleanResultBannerProps> = ({ summary, onDismiss }) => {
  const { t, text: { cleaning: text } } = useLanguage();
  const [showErrors, setShowErrors] = useState(false);

  const { freedBytes, trashedBytes, cleanedCount, errors, notes = [] } = summary;
  const outcome = [freedBytes > 0 && text.freed(size(freedBytes)), trashedBytes > 0 && text.trashed(size(trashedBytes))].filter(Boolean);
  const title = outcome.length > 0 ? outcome.join(' · ') : cleanedCount > 0 ? text.nothingLeft : text.failed;
  const Icon = errors.length > 0 ? TriangleAlert : CheckCircle2;

  return (
    // Sticky, so the result stays in view when the clean was started further down the page.
    <div className="sticky top-0 z-20 px-8 pb-4">
      <div role="status" className="mx-auto max-w-7xl rounded-md border border-ui-muted bg-ui-panel px-4 py-3">
        <div className="flex items-center gap-3">
          <Icon aria-hidden="true" className="size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-base font-ui-bold">{title}</div>
            <div className="text-sm text-ui-muted">
              {[cleanedCount > 0 && text.cleanedCount(cleanedCount), trashedBytes > 0 && text.trashedHint].filter(Boolean).join(' · ')}
            </div>
            {notes.map((note) => <div key={note} className="text-sm text-ui-muted"><bdi>{note}</bdi></div>)}
          </div>
          {errors.length > 0 && (
            <Button variant="link" aria-expanded={showErrors} onClick={() => setShowErrors((shown) => !shown)}>
              {text.errors(errors.length)}
            </Button>
          )}
          <IconButton label={t('dismiss')} onClick={onDismiss}>
            <X className="size-4.5" />
          </IconButton>
        </div>
        {showErrors && (
          <ul dir="ltr" className="mt-2 flex flex-col gap-1 border-t border-ui-line pt-2 text-sm text-ui-muted select-text">
            {errors.slice(0, MAX_VISIBLE_ERRORS).map((error) => <li key={error} className="wrap-anywhere">{error}</li>)}
            {errors.length > MAX_VISIBLE_ERRORS && <li>+{errors.length - MAX_VISIBLE_ERRORS}</li>}
          </ul>
        )}
      </div>
    </div>
  );
};
