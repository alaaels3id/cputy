import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { SpeedTestHistoryItem } from '../types';
import { Button, FactList, Notice, Page, PageHeader, SectionTitle } from '../ui';
import { formatRelativeTime } from '../utils/formatters';
import { runSpeedTest, type SpeedTestStage } from '../utils/speedTest';

const HISTORY_KEY = 'cputy_speedtest_history';
const MAX_HISTORY = 10;

/** Versions before 2.0 saved these made-up numbers when the download could not be measured. */
const isMadeUp = (item: SpeedTestHistoryItem) => item.downloadMbps === 177.7 && item.peakDownloadMbps === 204.4;

function readHistory(): SpeedTestHistoryItem[] {
  try {
    const saved: SpeedTestHistoryItem[] = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return saved.filter((item) => !isMadeUp(item));
  } catch {
    return [];
  }
}

/** Older saved results can hold a full name, which is shown as it is. */
const countryName = (country: string, language: string) =>
  /^[A-Z]{2}$/.test(country) ? new Intl.DisplayNames(language, { type: 'region' }).of(country) : country;

const CELL = 'h-12 border-t border-ui-line px-4 text-start';

/** Measures the internet connection, and keeps the last results to compare with. */
export const SpeedTestView: React.FC = () => {
  const { t, text: { screens: { speed: text } }, language } = useLanguage();
  const [history, setHistory] = useState(readHistory);
  const [stage, setStage] = useState<SpeedTestStage | null>(null);
  const [readings, setReadings] = useState<Partial<Record<SpeedTestStage, number>>>({});
  const [failed, setFailed] = useState(false);
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const saveHistory = (items: SpeedTestHistoryItem[]) => {
    setHistory(items);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  };

  const start = async () => {
    const controller = new AbortController();
    running.current = controller;
    setFailed(false);
    setReadings({});
    try {
      const result = await runSpeedTest({
        signal: controller.signal,
        onReading: (current, value) => {
          if (controller.signal.aborted) return;
          setStage(current);
          if (value !== null) setReadings((previous) => ({ ...previous, [current]: value }));
        },
      });
      saveHistory([{ id: `test-${result.testedAt}`, ...result }, ...history].slice(0, MAX_HISTORY));
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('Speed test failed:', err);
      setFailed(true);
    } finally {
      setStage(null);
    }
  };

  const latest = history[0];
  const isRunning = stage !== null;
  const shown = isRunning
    ? readings
    : latest && !failed ? { download: latest.downloadMbps, upload: latest.uploadMbps, ping: latest.pingMs } : {};
  const network = latest?.networkInfo;
  const verdict = (isEnough: boolean) => (isEnough ? text.enough : text.notEnough);
  const connection = [
    { label: text.location, value: network?.country && countryName(network.country, language) },
    { label: text.address, value: network?.ip },
    { label: text.server, value: network?.colo && `Cloudflare ${network.colo}` },
    { label: text.jitter, value: latest && `${latest.jitterMs} ms` },
  ].filter((fact) => fact.value);

  return (
    <Page>
      <PageHeader
        title={t('speedTest')}
        description={isRunning ? text.phases[stage] : latest ? text.lastTest(formatRelativeTime(latest.testedAt, language)) : text.description}
        actions={
          isRunning
            ? <Button variant="secondary" onClick={() => running.current?.abort()}>{text.stop}</Button>
            : <Button onClick={start}>{latest ? text.again : text.start}</Button>
        }
      />
      {failed && <Notice tone="problem" title={text.failed} hint={text.failedHint} />}

      <div className="grid grid-cols-3 gap-8">
        <Reading label={text.download} value={shown.download} unit="Mbps" />
        <Reading label={text.upload} value={shown.upload} unit="Mbps" />
        <Reading label={text.ping} value={shown.ping} unit="ms" />
      </div>

      {latest && !isRunning && !failed && (
        <div className="grid grid-cols-2 gap-10">
          <section className="flex flex-col gap-2.5">
            <SectionTitle>{text.enoughFor}</SectionTitle>
            <FactList
              facts={[
                { label: text.video, hint: text.videoNeeds, value: verdict(latest.downloadMbps >= 25) },
                { label: text.games, hint: text.gamesNeeds, value: verdict(latest.pingMs <= 50) },
                { label: text.calls, hint: text.callsNeeds, value: verdict(latest.uploadMbps >= 10) },
              ]}
            />
          </section>
          <section className="flex flex-col gap-2.5">
            <SectionTitle>{text.connection}</SectionTitle>
            <FactList facts={connection} />
          </section>
        </div>
      )}

      {history.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <SectionTitle>{text.history}</SectionTitle>
            <Button variant="link" onClick={() => saveHistory([])}>{text.clear}</Button>
          </div>
          <div className="overflow-hidden rounded-md border border-ui-line bg-ui-panel">
            <table className="w-full table-fixed text-[15px]">
              <thead>
                <tr className="text-sm text-ui-muted">
                  {[text.time, text.download, text.upload, text.ping].map((heading) => (
                    <th key={heading} scope="col" className="h-11 px-4 text-start font-ui-medium">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id}>
                    <th scope="row" className={`${CELL} font-ui-semibold`}>
                      {new Date(item.testedAt).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}
                    </th>
                    <td className={CELL}><bdi dir="ltr">{item.downloadMbps} Mbps</bdi></td>
                    <td className={CELL}><bdi dir="ltr">{item.uploadMbps} Mbps</bdi></td>
                    <td className={CELL}><bdi dir="ltr">{item.pingMs} ms</bdi></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </Page>
  );
};

const Reading: React.FC<{ label: string; value: number | undefined; unit: string }> = ({ label, value, unit }) => (
  <div className="border-t border-ui-line pt-4">
    <div className="text-base text-ui-muted">{label}</div>
    <bdi dir="ltr" className="block text-start text-[64px] leading-tight font-ui-bold tracking-[-0.03em] rtl:text-end">
      {value === undefined ? '–' : value >= 100 ? Math.round(value) : value}
      <span className="ms-2 text-[22px] font-ui-medium tracking-normal">{unit}</span>
    </bdi>
  </div>
);
