import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { ScanSchedule, ScanScheduleStatus } from '../types';
import { SegmentedControl, SELECT } from '../ui';
import { formatWeekdayTime } from '../utils/formatters';
import { SettingRow } from './SettingRow';

const INITIAL: ScanScheduleStatus = { frequency: 'off', weekday: 0, hour: 10, nextRunAt: null };
const FREQUENCIES = ['off', 'daily', 'weekly'] as const;

/** 1 January 2023 was a Sunday, day 0. */
const dayName = (weekday: number, language: string) =>
  new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(2023, 0, 1 + weekday));
const hourName = (hour: number, language: string) =>
  new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(new Date(2023, 0, 1, hour));

/** When CPUTY scans by itself. */
export const ScheduleSettings: React.FC = () => {
  const { language, text: { screens: { settings: text } } } = useLanguage();
  const [schedule, setSchedule] = useState(INITIAL);
  const { frequency, weekday, hour, nextRunAt } = schedule;

  useEffect(() => {
    window.cputyAPI?.getScanSchedule().then(setSchedule, (err) => console.error('Failed to read the scan schedule:', err));
  }, []);

  const change = async (changes: Partial<ScanSchedule>) => {
    const previous = schedule;
    setSchedule({ ...previous, ...changes, nextRunAt: null });
    try {
      const saved = await window.cputyAPI?.updateScanSchedule(changes);
      if (saved) setSchedule(saved);
    } catch (err) {
      console.error('Failed to save the scan schedule:', err);
      setSchedule(previous);
    }
  };

  const nextScan = nextRunAt === null ? undefined : text.nextScan(formatWeekdayTime(nextRunAt, language));

  return (
    <section>
      <SettingRow title={text.schedule} hint={text.scheduleHint}>
        <SegmentedControl
          label={text.schedule}
          options={FREQUENCIES.map((value) => ({ value, label: text.frequencies[value] }))}
          value={frequency}
          onChange={(value) => change({ frequency: value })}
        />
      </SettingRow>
      {frequency !== 'off' && (
        <SettingRow title={text.scheduleTime} hint={nextScan}>
          {frequency === 'weekly' && (
            <select aria-label={text.weekday} value={weekday} onChange={(event) => change({ weekday: Number(event.target.value) })} className={SELECT}>
              {Array.from({ length: 7 }, (_, day) => <option key={day} value={day}>{dayName(day, language)}</option>)}
            </select>
          )}
          <select aria-label={text.hour} value={hour} onChange={(event) => change({ hour: Number(event.target.value) })} className={SELECT}>
            {Array.from({ length: 24 }, (_, value) => <option key={value} value={value}>{hourName(value, language)}</option>)}
          </select>
        </SettingRow>
      )}
    </section>
  );
};
