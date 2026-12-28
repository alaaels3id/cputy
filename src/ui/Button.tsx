import React from 'react';
import { clsx } from 'clsx';
import { FOCUS_RING } from './styles';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` is the screen's one main action; `link` is for small text actions. */
  variant?: 'primary' | 'secondary' | 'link';
  size?: 'md' | 'lg';
}

const VARIANTS = {
  primary: 'bg-ui-action text-ui-on-action enabled:hover:opacity-85',
  secondary: 'border border-ui-muted text-ui-ink enabled:hover:bg-ui-selected',
  link: 'text-ui-ink underline underline-offset-4 enabled:hover:text-ui-reclaim-text',
} as const;

const SIZES = { md: 'h-11 px-4.5 text-[15px]', lg: 'h-12 px-6 text-base' } as const;

export const Button: React.FC<ButtonProps> = ({ variant = 'primary', size = 'md', className, ...props }) => (
  <button
    type="button"
    className={clsx(
      'inline-flex items-center justify-center gap-2 rounded-md font-ui-semibold whitespace-nowrap cursor-pointer',
      'disabled:opacity-45 disabled:cursor-default',
      FOCUS_RING,
      VARIANTS[variant],
      variant === 'link' ? 'h-11 text-[15px]' : SIZES[size],
      className
    )}
    {...props}
  />
);
