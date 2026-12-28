import React from 'react';
import { HEADING_COLOR } from './styles';

interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  /** Buttons at the far end of the row. */
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, actions }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className={`text-[26px] leading-snug font-ui-bold ${HEADING_COLOR}`}>{title}</h1>
      {description && <p className="text-[15px] text-ui-muted">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
  </div>
);
