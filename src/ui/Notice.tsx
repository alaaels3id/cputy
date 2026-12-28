import React from 'react';
import { CheckCircle2, TriangleAlert, X } from 'lucide-react';
import { IconButton } from './IconButton';

interface NoticeProps {
  /** `problem` is announced to screen readers right away. */
  tone?: 'done' | 'problem';
  title: React.ReactNode;
  hint?: React.ReactNode;
  children?: React.ReactNode;
  dismissLabel?: string;
  onDismiss?: () => void;
}

/** The outcome of something the user just did. */
export const Notice: React.FC<NoticeProps> = ({ tone = 'done', title, hint, children, dismissLabel = '', onDismiss }) => {
  const Icon = tone === 'problem' ? TriangleAlert : CheckCircle2;
  return (
    <div
      role={tone === 'problem' ? 'alert' : 'status'}
      className="flex flex-wrap items-center gap-3 rounded-md border border-ui-muted bg-ui-panel px-4 py-3"
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-base font-ui-semibold wrap-anywhere">{title}</div>
        {hint && <div className="text-sm text-ui-muted">{hint}</div>}
      </div>
      {children}
      {onDismiss && (
        <IconButton label={dismissLabel} onClick={onDismiss}>
          <X className="size-4.5" />
        </IconButton>
      )}
    </div>
  );
};
