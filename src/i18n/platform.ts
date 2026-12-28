/** Whether the app runs on Windows, for text that names the system. */
export const isWin =
  typeof window !== 'undefined' &&
  Boolean(
    window.cputyAPI?.platform === 'win32' ||
      navigator.platform?.includes('Win') ||
      navigator.userAgent?.includes('Windows')
  );
