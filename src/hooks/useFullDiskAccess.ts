import { useCallback, useEffect, useState } from 'react';
import type { FullDiskAccessStatus } from '../types';

const DISMISSED_KEY = 'cputy.fullDiskAccessNoticeDismissed';

/**
 * Full Disk Access status on macOS, checked again whenever the window regains focus (the user may
 * have just changed it in System Settings), plus whether the user dismissed the notice.
 */
export function useFullDiskAccess() {
  const [status, setStatus] = useState<FullDiskAccessStatus>('unknown');
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED_KEY) === '1');

  useEffect(() => {
    const api = window.cputyAPI;
    if (!api?.getFullDiskAccessStatus) return;
    const refresh = () => {
      api.getFullDiskAccessStatus().then(setStatus, () => setStatus('unknown'));
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const dismiss = useCallback(() => {
    localStorage.setItem(DISMISSED_KEY, '1');
    setDismissed(true);
  }, []);

  return { status, showNotice: status === 'denied' && !dismissed, dismiss };
}
