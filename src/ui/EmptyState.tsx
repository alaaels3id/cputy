import React from 'react';
import { HEADING_COLOR } from './styles';

export const EmptyState: React.FC<{ title: string; hint?: string }> = ({ title, hint }) => (
  <div className="py-14 border-t border-ui-line">
    <h2 className={`text-lg font-ui-bold ${HEADING_COLOR}`}>{title}</h2>
    {hint && <p className="text-[15px] text-ui-muted">{hint}</p>}
  </div>
);
