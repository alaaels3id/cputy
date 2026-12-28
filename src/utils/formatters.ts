import type { Language } from '../i18n';

export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/** How long ago a moment was, in the interface language: "3 minutes ago", "قبل 3 دقائق". */
export function formatRelativeTime(timestamp: number, language: Language): string {
  const rtf = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  const minutes = Math.round((timestamp - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 60) return rtf.format(days, 'day');
  const months = Math.round(days / 30);
  if (Math.abs(months) < 24) return rtf.format(months, 'month');
  return rtf.format(Math.round(days / 365), 'year');
}

/** Shortens the user's home folder to ~. */
export function formatPath(fullPath: string): string {
  return fullPath.replace(/^(\/Users\/(?!Shared(?:\/|$))[^/]+|[A-Za-z]:\\Users\\(?!Public(?:\\|$))[^\\]+)(?=[/\\]|$)/, '~');
}

/** A length of time in its two largest units: "5 days, 3 hours". */
export function formatDuration(seconds: number, language: Language): string {
  const units = [
    { unit: 'day', value: Math.floor(seconds / 86400) },
    { unit: 'hour', value: Math.floor((seconds % 86400) / 3600) },
    { unit: 'minute', value: Math.floor((seconds % 3600) / 60) },
  ];
  const first = units.findIndex(({ value }) => value > 0);
  const shown = first === -1 ? units.slice(-1) : units.slice(first, first + 2).filter(({ value }) => value > 0);
  return new Intl.ListFormat(language, { type: 'unit' }).format(
    shown.map(({ unit, value }) => new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: 'long' }).format(value))
  );
}
