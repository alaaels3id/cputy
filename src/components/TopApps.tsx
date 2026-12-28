import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { createMockUsage } from '../mockData';
import type { AppUsage } from '../types';
import { ByteSize, SectionTitle, SegmentedControl } from '../ui';

const REFRESH_MS = 5000;
const SHOWN = 6;
const CELL = 'h-12 border-t border-ui-line px-4';

/** The apps that use the processor or memory most. It measures only while it is on screen. */
export const TopApps: React.FC = () => {
  const { text: { screens: { health: text } } } = useLanguage();
  const [apps, setApps] = useState<AppUsage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sortBy, setSortBy] = useState<'cpuPercent' | 'memoryBytes'>('cpuPercent');

  useEffect(() => {
    let isShown = true;
    let timer: ReturnType<typeof setTimeout>;
    const measure = async (isFirst: boolean) => {
      // The window can be hidden for days, and measuring costs a little itself.
      if (isFirst || !document.hidden) {
        try {
          const usage = window.cputyAPI ? await window.cputyAPI.getAppUsage() : createMockUsage();
          if (!isShown) return;
          setApps(usage);
          setFailed(false);
        } catch (err) {
          console.error('Could not measure the running apps:', err);
          if (isShown) setFailed(true);
        }
      }
      if (isShown) timer = setTimeout(() => measure(false), REFRESH_MS);
    };
    measure(true);
    return () => {
      isShown = false;
      clearTimeout(timer);
    };
  }, []);

  const shown = [...(apps ?? [])].sort((a, b) => b[sortBy] - a[sortBy]).slice(0, SHOWN);

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle>{text.topApps}</SectionTitle>
        <SegmentedControl
          label={text.sortBy}
          options={[{ value: 'cpuPercent', label: text.cpu }, { value: 'memoryBytes', label: text.memory }]}
          value={sortBy}
          onChange={setSortBy}
        />
      </div>
      {shown.length === 0 ? (
        <p className="text-[15px] text-ui-muted">{failed ? text.topAppsFailed : text.topAppsReading}</p>
      ) : (
        <div className="overflow-hidden rounded-md border border-ui-line bg-ui-panel">
          <table className="w-full table-fixed text-[15px]">
            <thead>
              <tr className="text-sm text-ui-muted">
                <th scope="col" className="h-11 w-1/2 px-4 text-start font-ui-medium">{text.app}</th>
                <th scope="col" className="px-4 text-end font-ui-medium">{text.cpu}</th>
                <th scope="col" className="px-4 text-end font-ui-medium">{text.memory}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((app) => (
                <tr key={app.name}>
                  <th scope="row" title={app.name} className={`${CELL} font-ui-semibold`}>
                    {/* Left to right, so a long name is cut at its end in Arabic too. */}
                    <span dir="ltr" className="block truncate text-left in-[[dir=rtl]]:text-right">{app.name}</span>
                  </th>
                  <td className={`${CELL} text-end`}><bdi dir="ltr">{app.cpuPercent.toFixed(1)}%</bdi></td>
                  <td className={`${CELL} text-end`}><ByteSize bytes={app.memoryBytes} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
