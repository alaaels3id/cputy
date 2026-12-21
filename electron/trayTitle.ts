/**
 * The CPU percentage shown next to the tray icon in the macOS menu bar. It always has the same
 * number of characters ("  3.2%", " 42.6%", "100.0%"), padded with figure spaces, which are as
 * wide as a digit in the monospaced-digit font the title uses. Without that, the title grew and
 * shrank with the value and pushed the other menu bar icons around.
 */
const FIGURE_SPACE = '\u2007';
const WIDTH = '100.0'.length;

export function formatTrayPercent(value: number): string {
  const clamped = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return `${clamped.toFixed(1).padStart(WIDTH, FIGURE_SPACE)}%`;
}
