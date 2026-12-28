import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { AppUpdateStatus } from '../types';
import { Button } from '../ui';
import { SettingRow } from './SettingRow';

const RELEASES_URL = 'https://github.com/alaaels3id/cputy/releases';

/** Shows the installed version, and takes an update from finding it to installing it. */
export const SoftwareUpdateRow: React.FC = () => {
  const { text: { screens: { settings: text } } } = useLanguage();
  const [status, setStatus] = useState<AppUpdateStatus>({ state: 'idle', currentVersion: '' });

  useEffect(() => {
    const api = window.cputyAPI;
    if (!api) return;
    api.getUpdateStatus?.().then(setStatus, (err) => console.error('Failed to read the update status:', err));
    return api.onUpdateStatusChange?.(setStatus);
  }, []);

  const run = async (action: (() => Promise<unknown>) | undefined) => {
    try {
      await action?.();
    } catch (err) {
      setStatus((current) => ({ ...current, state: 'error', error: err instanceof Error ? err.message : String(err) }));
    }
  };
  const check = () => {
    setStatus((current) => ({ ...current, state: 'checking' }));
    run(async () => {
      const result = await window.cputyAPI?.checkForUpdates?.();
      setStatus((current) => result ?? { ...current, state: 'idle' });
    });
  };

  const newVersion = `\u2066${status.updateInfo?.version ?? ''}\u2069`;
  const percent = Math.round(status.progress?.percent ?? 0);
  const hint = {
    idle: status.currentVersion ? text.version(`\u2066${status.currentVersion}\u2069`) : undefined,
    checking: text.checking,
    'not-available': `${text.upToDate} (\u2066${status.currentVersion}\u2069)`,
    available: text.available(newVersion),
    downloading: text.downloading(percent),
    downloaded: text.ready(newVersion),
    error: status.error || text.updateFailed,
  }[status.state];

  return (
    <>
      <SettingRow title={text.updates} hint={<span role="status">{hint}</span>}>
        {(status.state === 'available' || status.state === 'error') && (
          // The main process hands https links to the system browser.
          <Button variant="link" onClick={() => window.open(status.updateInfo?.downloadUrl ?? RELEASES_URL, '_blank', 'noopener')}>
            {text.openRelease}
          </Button>
        )}
        {status.state === 'available' ? (
          <Button onClick={() => run(window.cputyAPI?.startDownloadUpdate)}>{text.downloadUpdate}</Button>
        ) : status.state === 'downloaded' ? (
          <Button onClick={() => run(window.cputyAPI?.quitAndInstallUpdate)}>{text.install}</Button>
        ) : status.state === 'downloading' ? (
          <div role="progressbar" aria-label={text.updates} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 w-40 overflow-hidden rounded-xs bg-ui-selected">
            <div className="h-full bg-ui-disk-3" style={{ width: `${percent}%` }} />
          </div>
        ) : (
          <Button variant="secondary" disabled={status.state === 'checking'} onClick={check}>
            {status.state === 'checking' ? text.checking : text.check}
          </Button>
        )}
      </SettingRow>
      {status.state === 'available' && status.updateInfo?.releaseNotes && (
        <div className="mb-4 rounded-md border border-ui-line bg-ui-panel p-4 text-sm">
          <div className="font-ui-semibold">{text.whatsNew}</div>
          <p dir="auto" className="max-h-48 overflow-y-auto whitespace-pre-line text-ui-muted select-text">{status.updateInfo.releaseNotes}</p>
        </div>
      )}
    </>
  );
};
