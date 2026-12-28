import React from 'react';
import { clsx } from 'clsx';
import { ByteSize } from './ByteSize';
import { FOCUS_RING, INPUT_ACCENT } from './styles';

interface CheckRowProps {
  name: string;
  /** What happens if the item is removed, or why it stays. */
  note?: string;
  bytes: number;
  checked: boolean;
  /** Leave out for an item that is listed but cannot be selected. */
  onChange?: (checked: boolean) => void;
}

/** One item that can be selected for cleaning. The whole row is the checkbox's label. */
export const CheckRow: React.FC<CheckRowProps> = ({ name, note, bytes, checked, onChange }) => (
  <label
    className={clsx(
      'flex items-center gap-3.5 min-h-15.5 py-1.5 border-t border-ui-line',
      onChange ? 'cursor-pointer' : 'cursor-default'
    )}
  >
    <input
      type="checkbox"
      checked={checked}
      disabled={!onChange}
      onChange={(event) => onChange?.(event.target.checked)}
      className={clsx('size-5 shrink-0 disabled:cursor-default!', INPUT_ACCENT, FOCUS_RING)}
    />
    <span className="flex-1 min-w-0">
      <span className="block text-base font-ui-semibold wrap-anywhere">
        <bdi>{name}</bdi>
      </span>
      {note && <span className="block text-sm text-ui-muted wrap-anywhere">{note}</span>}
    </span>
    <ByteSize bytes={bytes} className="text-base font-ui-semibold" />
  </label>
);
