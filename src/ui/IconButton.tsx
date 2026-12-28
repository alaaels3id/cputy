import React from 'react';
import { clsx } from 'clsx';
import { FOCUS_RING } from './styles';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Says what the button does: it has no visible text. */
  label: string;
}

export const IconButton: React.FC<IconButtonProps> = ({ label, className, ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={clsx(
      'inline-flex size-9 shrink-0 items-center justify-center rounded-md text-ui-muted cursor-pointer enabled:hover:bg-ui-selected enabled:hover:text-ui-ink',
      FOCUS_RING,
      className
    )}
    {...props}
  />
);
