import React from 'react';

interface SettingRowProps {
  title: string;
  hint?: React.ReactNode;
  /** The control that changes the setting. */
  children: React.ReactNode;
  /** `label` makes the whole row click its one checkbox. */
  as?: 'div' | 'label';
}

export const SettingRow: React.FC<SettingRowProps> = ({ title, hint, children, as: Row = 'div' }) => (
  <Row className={`flex min-h-16 flex-wrap items-center justify-between gap-3 border-t border-ui-line py-2.5 ${Row === 'label' ? 'cursor-pointer' : ''}`}>
    <span className="min-w-52 flex-1">
      <span className="block text-base font-ui-semibold">{title}</span>
      {hint && <span className="block text-sm text-ui-muted">{hint}</span>}
    </span>
    <span className="flex flex-wrap items-center gap-3">{children}</span>
  </Row>
);
