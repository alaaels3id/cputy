import { clsx } from 'clsx';
import type { Option } from './RadioOptions';

interface SegmentedControlProps<T extends string> {
  /** Names the group for screen readers. */
  label: string;
  options: ReadonlyArray<Option<T>>;
  value: T;
  onChange: (value: T) => void;
}

/** Switches between a few short choices that are always visible. */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-ui-muted overflow-hidden">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={clsx(
            'flex-1 h-11 px-4.5 text-[15px] font-ui-semibold whitespace-nowrap cursor-pointer',
            // Inside the group's clipped border, so the ring is drawn inwards.
            'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ui-focus',
            option.value === value ? 'bg-ui-action text-ui-on-action' : 'text-ui-ink hover:bg-ui-selected'
          )}
        >
          <bdi>{option.label}</bdi>
        </button>
      ))}
    </div>
  );
}
