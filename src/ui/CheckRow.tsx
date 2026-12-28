import React, { useEffect, useRef } from 'react';
import { clsx } from 'clsx';
import { ByteSize } from './ByteSize';
import { FOCUS_RING, INPUT_ACCENT } from './styles';

interface CheckRowProps {
  name: string;
  /** What happens if the item is removed, or why it stays. */
  note?: string;
  /** Tooltip of the name, e.g. the full path. */
  hint?: string;
  bytes: number;
  checked: boolean;
  /** Only some of the items inside are selected. */
  partial?: boolean;
  /** Leave out for an item that is listed but cannot be selected. */
  onChange?: (checked: boolean) => void;
  /** Buttons for this item. They sit outside the label, so using them does not select the item. */
  actions?: React.ReactNode;
  /** An item inside the row above it. */
  nested?: boolean;
}

/** One item that can be selected for cleaning. The text is the checkbox's label. */
export const CheckRow: React.FC<CheckRowProps> = ({ name, note, hint, bytes, checked, partial = false, onChange, actions, nested = false }) => {
  const input = useRef<HTMLInputElement>(null);

  // The "some selected" state exists only as a DOM property.
  useEffect(() => {
    if (input.current) input.current.indeterminate = partial;
  }, [partial]);

  return (
    <div className={clsx('flex items-center gap-3.5 border-t border-ui-line', nested && 'ps-8.5')}>
      <label
        className={clsx(
          'flex flex-1 min-w-0 items-center gap-3.5 py-1.5',
          nested ? 'min-h-11' : 'min-h-15.5',
          onChange ? 'cursor-pointer' : 'cursor-default'
        )}
      >
        <input
          ref={input}
          type="checkbox"
          checked={checked}
          disabled={!onChange}
          onChange={(event) => onChange?.(event.target.checked)}
          className={clsx('size-5 shrink-0 disabled:cursor-default!', INPUT_ACCENT, FOCUS_RING)}
        />
        <span className="flex-1 min-w-0" title={hint}>
          <span className={clsx('block wrap-anywhere', nested ? 'text-[15px]' : 'text-base font-ui-semibold')}>
            <bdi>{name}</bdi>
          </span>
          {note && <span className="block text-sm text-ui-muted wrap-anywhere">{note}</span>}
        </span>
      </label>
      {actions}
      <ByteSize bytes={bytes} className={clsx('min-w-18 text-end', nested ? 'text-[15px]' : 'text-base font-ui-semibold')} />
    </div>
  );
};
