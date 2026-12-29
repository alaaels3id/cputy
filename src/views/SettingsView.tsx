import React, { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { ScheduleSettings } from '../components/ScheduleSettings';
import { SettingRow } from '../components/SettingRow';
import { SoftwareUpdateRow } from '../components/SoftwareUpdateRow';
import { useFont } from '../context/FontContext';
import { isWin } from '../i18n/platform';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import type { NotificationSettings } from '../types';
import { Button, FOCUS_RING, INPUT_ACCENT, Page, PageHeader, SectionTitle, SegmentedControl, SELECT } from '../ui';

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  enabled: true,
  sound: true,
  notifyOnPurge: true,
  notifyOnHighCpu: false,
  cpuThreshold: 85,
  notifyOnHighRam: false,
  ramThreshold: 85,
  notifyOnCleanComplete: true,
};

const THRESHOLDS = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
const LANGUAGES = [{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }] as const;

export const SettingsView: React.FC = () => {
  const { t, language, setLanguage, text: { screens: { settings: text } } } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { currentFont, setFont, availableFonts } = useFont();
  const [notifications, setNotifications] = useState(DEFAULT_NOTIFICATIONS);
  const [testSent, setTestSent] = useState(false);

  useEffect(() => {
    window.cputyAPI?.getNotificationSettings().then(setNotifications, (err) => console.error('Failed to read notification settings:', err));
  }, []);

  const change = async (changes: Partial<NotificationSettings>) => {
    const previous = notifications;
    setNotifications({ ...previous, ...changes });
    try {
      await window.cputyAPI?.updateNotificationSettings(changes);
    } catch (err) {
      console.error('Failed to save notification settings:', err);
      setNotifications(previous);
    }
  };

  const checkbox = (key: 'enabled' | 'sound' | 'notifyOnCleanComplete' | 'notifyOnPurge' | 'notifyOnHighCpu' | 'notifyOnHighRam', label?: string) => (
    <input
      type="checkbox"
      aria-label={label}
      checked={notifications[key]}
      disabled={key !== 'enabled' && !notifications.enabled}
      onChange={(event) => change({ [key]: event.target.checked })}
      className={clsx('size-5.5 disabled:opacity-45', INPUT_ACCENT, FOCUS_RING)}
    />
  );
  const threshold = (key: 'cpuThreshold' | 'ramThreshold', isOn: boolean) => (
    <select
      aria-label={text.thresholdLabel}
      value={notifications[key]}
      disabled={!isOn || !notifications.enabled}
      onChange={(event) => change({ [key]: Number(event.target.value) })}
      className={clsx(SELECT, 'disabled:opacity-45')}
    >
      {THRESHOLDS.map((percent) => <option key={percent} value={percent}>{percent}%</option>)}
    </select>
  );

  return (
    <Page>
      <PageHeader title={t('preferencesLogs')} />
      <section>
        <SettingRow title={text.appearance} hint={text.appearanceHint}>
          <SegmentedControl
            label={text.appearance}
            options={(['system', 'light', 'dark'] as const).map((value) => ({ value, label: text.themes[value] }))}
            value={theme}
            onChange={setTheme}
          />
        </SettingRow>
        <SettingRow title={text.language} hint={text.languageHint}>
          <SegmentedControl label={text.language} options={LANGUAGES} value={language} onChange={setLanguage} />
        </SettingRow>
        <SettingRow title={text.font} hint={text.fontHint}>
          <select aria-label={text.font} value={currentFont} onChange={(event) => setFont(event.target.value)} className={clsx(SELECT, 'min-w-45')}>
            {availableFonts.map((font) => <option key={font.id} value={font.id}>{font.name}</option>)}
          </select>
        </SettingRow>
      </section>

      <ScheduleSettings />

      <section>
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <SectionTitle>{text.notifications}</SectionTitle>
          <Button variant="link" disabled={!notifications.enabled} onClick={() => window.cputyAPI?.testNotification().then(setTestSent)}>{text.test}</Button>
        </div>
        {testSent && <p role="status" className="mb-2.5 text-sm text-ui-muted">{text.testSent}</p>}
        <SettingRow as="label" title={text.enabled} hint={text.enabledHint}>{checkbox('enabled')}</SettingRow>
        <SettingRow as="label" title={text.sound}>{checkbox('sound')}</SettingRow>
        <SettingRow as="label" title={text.onClean} hint={text.onCleanHint}>{checkbox('notifyOnCleanComplete')}</SettingRow>
        {!isWin && <SettingRow as="label" title={text.onPurge}>{checkbox('notifyOnPurge')}</SettingRow>}
        <SettingRow title={text.onHighCpu} hint={text.threshold(notifications.cpuThreshold)}>
          {threshold('cpuThreshold', notifications.notifyOnHighCpu)}
          {checkbox('notifyOnHighCpu', text.onHighCpu)}
        </SettingRow>
        <SettingRow title={text.onHighRam} hint={text.threshold(notifications.ramThreshold)}>
          {threshold('ramThreshold', notifications.notifyOnHighRam)}
          {checkbox('notifyOnHighRam', text.onHighRam)}
        </SettingRow>
      </section>

      <section>
        <div className="mb-2.5"><SectionTitle>{text.app}</SectionTitle></div>
        <SoftwareUpdateRow />
        <SettingRow title={text.logs} hint={text.logsHint}>
          <Button variant="secondary" onClick={() => window.cputyAPI?.openLogsFolder()}>{text.openLogs}</Button>
        </SettingRow>
      </section>
    </Page>
  );
};
