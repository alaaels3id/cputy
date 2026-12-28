import React from 'react';

interface ActionBarProps {
  /** What the action applies to, e.g. the selected size. */
  summary: React.ReactNode;
  note?: string;
  children: React.ReactNode;
}

/** Stays at the bottom of a screen, with the screen's one main action. */
export const ActionBar: React.FC<ActionBarProps> = ({ summary, note, children }) => (
  <footer className="sticky bottom-0 flex flex-wrap items-center justify-between gap-4 px-8 py-3.5 bg-ui-panel border-t border-ui-line">
    <div className="min-w-60 flex-1">
      <div className="text-lg font-ui-bold">{summary}</div>
      {note && <div className="text-sm text-ui-muted">{note}</div>}
    </div>
    <div className="flex flex-wrap items-center gap-4.5">{children}</div>
  </footer>
);
