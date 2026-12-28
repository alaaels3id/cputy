import React, { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { useLanguage } from '../context/LanguageContext';
import { TopApps } from '../components/TopApps';
import type { SystemStats } from '../types';
import { Button, ByteSize, DiskBar, DISK_TONES, FactList, Notice, Page, PageHeader, SectionTitle, type DiskSegment } from '../ui';
import { formatBytes, formatDuration } from '../utils/formatters';

interface SystemHealthViewProps {
  stats: SystemStats | null;
  onRefresh: () => void;
}

/** Readings arrive every 1.5 seconds, so this many cover a minute. */
const MAX_READINGS = 40;
const NEEDS_ADMIN = /administrator|sudo|Permission denied|Operation not permitted/;

type PurgeOutcome = 'done' | 'needs-admin' | 'failed';

const isolate = (value: string) => `\u2066${value}\u2069`;

export const SystemHealthView: React.FC<SystemHealthViewProps> = ({ stats, onRefresh }) => {
  const { t, text: { screens: { health: text } }, language } = useLanguage();
  const [readings, setReadings] = useState<number[]>([]);
  const [isPurging, setIsPurging] = useState(false);
  const [outcome, setOutcome] = useState<PurgeOutcome | null>(null);

  useEffect(() => {
    if (stats) setReadings((current) => [...current, stats.cpu.usagePercent].slice(-MAX_READINGS));
  }, [stats]);

  if (!stats) {
    return (
      <Page>
        <PageHeader title={t('systemHealth')} description={text.reading} />
      </Page>
    );
  }

  const { cpu, memory } = stats;
  const isWindows = stats.platform === 'win32';
  const cpuPercent = Math.round(cpu.usagePercent);

  // Only macOS reports what used memory is made of.
  const kinds: DiskSegment[] = [
    { id: 'active', label: text.active, bytes: memory.activeBytes ?? 0, tone: 'disk-1' },
    { id: 'wired', label: text.wired, bytes: memory.wiredBytes ?? 0, tone: 'disk-3' },
    { id: 'compressed', label: text.compressed, bytes: memory.compressedBytes ?? 0, tone: 'disk-5' },
  ];
  const segments: DiskSegment[] = [
    ...(kinds.some((kind) => kind.bytes > 0) ? kinds : [{ id: 'used', label: text.used, bytes: memory.usedBytes, tone: 'disk-3' as const }]),
    { id: 'available', label: text.available, bytes: memory.freeBytes, tone: 'free' },
  ];

  const purge = async (elevated: boolean) => {
    setIsPurging(true);
    setOutcome(null);
    try {
      const result = await window.cputyAPI.purgeRAM(elevated);
      setOutcome(result.success ? 'done' : !elevated && NEEDS_ADMIN.test(result.message) ? 'needs-admin' : 'failed');
      onRefresh();
    } catch {
      setOutcome('failed');
    } finally {
      setIsPurging(false);
    }
  };

  return (
    <Page>
      <PageHeader title={t('systemHealth')} />
      {outcome && (
        <Notice
          tone={outcome === 'done' ? 'done' : 'problem'}
          title={outcome === 'done' ? text.purged : outcome === 'needs-admin' ? text.purgeNeedsAdmin : text.purgeFailed}
          dismissLabel={t('dismiss')}
          onDismiss={() => setOutcome(null)}
        >
          {outcome === 'needs-admin' && <Button variant="secondary" onClick={() => purge(true)}>{text.purgeAsAdmin}</Button>}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <SectionTitle>{text.cpu}</SectionTitle>
            <bdi dir="ltr" className="text-[40px] leading-none font-ui-bold">{cpuPercent}%</bdi>
          </div>
          <CpuChart readings={readings} label={text.cpuChart(cpuPercent)} />
          <p className="text-sm text-ui-muted">
            {text.lastMinute} · <bdi>{cpu.model}</bdi> · {text.cores(cpu.cores)}
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <SectionTitle>{text.memory}</SectionTitle>
            <bdi dir="ltr" className="text-[40px] leading-none font-ui-bold">{Math.round(memory.usagePercent)}%</bdi>
          </div>
          <DiskBar
            totalBytes={memory.totalBytes}
            segments={segments}
            label={text.memoryLabel(isolate(formatBytes(memory.usedBytes)), isolate(formatBytes(memory.totalBytes)))}
          />
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
            {segments.map((segment) => (
              <li key={segment.id} className="flex items-center gap-2">
                <span aria-hidden="true" className={clsx('size-3 rounded-xs', DISK_TONES[segment.tone], segment.tone === 'free' && 'border border-ui-muted')} />
                {segment.label} <ByteSize bytes={segment.bytes} className="font-ui-semibold" />
              </li>
            ))}
          </ul>
          {/* Windows has no such command. */}
          {!isWindows && (
            <div>
              <Button variant="secondary" disabled={isPurging} onClick={() => purge(false)}>{isPurging ? text.purging : text.purge}</Button>
            </div>
          )}
        </section>

        <TopApps />

        <section className="flex flex-col gap-2.5">
          <SectionTitle>{text.computer}</SectionTitle>
          <FactList
            facts={[
              { label: text.system, value: stats.osVersion },
              { label: text.name, value: stats.hostname },
              { label: text.uptime, value: formatDuration(stats.uptime, language) },
              // Windows does not measure it and always reports zeros.
              ...(isWindows ? [] : [{ label: text.load, value: cpu.loadAverage.map((load) => load.toFixed(1)).join(' · ') }]),
            ]}
          />
        </section>
      </div>
    </Page>
  );
};

const CHART = { width: 600, height: 140 };

/** Processor use over time, newest on the right. */
const CpuChart: React.FC<{ readings: number[]; label: string }> = ({ readings, label }) => {
  const step = CHART.width / (MAX_READINGS - 1);
  const firstX = CHART.width - (readings.length - 1) * step;
  const points = readings.map((percent, index) => `${(firstX + index * step).toFixed(1)},${(CHART.height * (1 - percent / 100)).toFixed(1)}`);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${CHART.width} ${CHART.height}`}
      preserveAspectRatio="none"
      className="h-37.5 w-full rounded-md border border-ui-line bg-ui-panel"
    >
      {points.length > 1 && (
        <>
          <polygon points={`${firstX},${CHART.height} ${points.join(' ')} ${CHART.width},${CHART.height}`} className="fill-ui-disk-6" />
          <polyline points={points.join(' ')} fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" className="stroke-ui-disk-3" />
        </>
      )}
    </svg>
  );
};
