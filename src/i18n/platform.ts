/** Whether the app runs on Windows, for text that names the system. */
export const isWin =
  typeof window !== 'undefined' &&
  Boolean(
    window.cputyAPI?.platform === 'win32' ||
      navigator.platform?.includes('Win') ||
      navigator.userAgent?.includes('Windows')
  );

/** What the system calls the place deleted items go to. */
export const binEn = isWin ? 'Recycle Bin' : 'Trash';
/** The same in Arabic, as in "moved to …" and "the … is emptied". */
export const binAr = isWin ? 'سلة المحذوفات' : 'السلة';
export const toBinAr = isWin ? 'لسلة المحذوفات' : 'للسلة';
