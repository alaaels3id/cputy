import React from 'react';
import { clsx } from 'clsx';
import { FOCUS_RING } from './styles';

interface SearchInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({ label, value, onChange, className }) => (
  <input
    type="search"
    value={value}
    onChange={(event) => onChange(event.target.value)}
    aria-label={label}
    placeholder={label}
    className={clsx('h-11 rounded-md border border-ui-muted bg-ui-panel px-3.5 text-[15px] placeholder:text-ui-muted', FOCUS_RING, className)}
  />
);
