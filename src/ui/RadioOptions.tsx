import React, { useId } from 'react';
import { clsx } from 'clsx';
import { FOCUS_RING, INPUT_ACCENT } from './styles';

export interface Option<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface RadioOptionsProps<T extends string> {
  /** Names the group for screen readers. */
  label: string;
  options: ReadonlyArray<Option<T>>;
  value: T;
  onChange: (value: T) => void;
  /** `inline` puts the options on one row and leaves their hints out. */
  layout?: 'stacked' | 'inline';
}

export function RadioOptions<T extends string>({ label, options, value, onChange, layout = 'stacked' }: RadioOptionsProps<T>) {
  const name = useId();
  const inline = layout === 'inline';
  return (
    <div role="radiogroup" aria-label={label} className={clsx('flex', inline ? 'flex-wrap gap-x-4.5' : 'flex-col')}>
      {options.map((option) => (
        <label key={option.value} className={clsx('flex items-center cursor-pointer text-[15px]', inline ? 'min-h-11 gap-2' : 'min-h-13 gap-3')}>
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className={clsx('size-4.5 shrink-0 rounded-full', INPUT_ACCENT, FOCUS_RING)}
          />
          <span>
            <span className={clsx('block', !inline && 'font-ui-semibold')}>{option.label}</span>
            {!inline && option.hint && <span className="block text-sm text-ui-muted">{option.hint}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}
