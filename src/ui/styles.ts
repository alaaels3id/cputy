import { clsx } from 'clsx';

export const INPUT_ACCENT = 'accent-ui-ink cursor-pointer';

/** Keyboard focus ring shared by every control. */
export const FOCUS_RING =
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ui-focus';

export const SELECT = clsx('h-11 cursor-pointer rounded-md border border-ui-muted bg-ui-panel px-3 text-[15px]', FOCUS_RING);
