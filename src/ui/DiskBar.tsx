import React from 'react';
import { clsx } from 'clsx';
import { ByteSize } from './ByteSize';

/** Background and text of each part of the disk. */
export const DISK_TONES = {
  'disk-1': 'bg-ui-disk-1 text-ui-on-disk-1',
  'disk-2': 'bg-ui-disk-2 text-ui-on-disk-2',
  'disk-3': 'bg-ui-disk-3 text-ui-on-disk-3',
  'disk-4': 'bg-ui-disk-4 text-ui-on-disk-4',
  'disk-5': 'bg-ui-disk-5 text-ui-on-disk-5',
  'disk-6': 'bg-ui-disk-6 text-ui-on-disk-6',
  reclaim: 'bg-ui-reclaim text-transparent',
  'reclaim-idle': 'bg-ui-reclaim-idle text-transparent',
  free: 'bg-ui-panel text-ui-ink',
} as const;

export interface DiskSegment {
  id: string;
  label: string;
  bytes: number;
  /** `reclaim` is space that will be freed; `reclaim-idle` could be, but is not selected. */
  tone: keyof typeof DISK_TONES;
}

interface DiskBarProps {
  segments: DiskSegment[];
  /** The disk's capacity: a segment's width is its share of this. */
  totalBytes: number;
  /** Says in words what the bar shows. */
  label: string;
  /** Writes names and sizes inside the segments wide enough for them. */
  detailed?: boolean;
}

/** A segment narrower than this share of the disk has no room for the text. */
const MIN_SHARE_FOR_NAME = 0.045;
const MIN_SHARE_FOR_SIZE = 0.065;

/** The whole disk on one line, each part as wide as the space it takes. */
export const DiskBar: React.FC<DiskBarProps> = ({ segments, totalBytes, label, detailed = false }) => (
  <div
    role="img"
    aria-label={label}
    className={clsx('flex shrink-0 rounded-md border border-ui-line bg-ui-panel overflow-hidden', detailed ? 'h-28' : 'h-7')}
  >
    {segments.map((segment) => {
      const share = totalBytes > 0 ? segment.bytes / totalBytes : 0;
      return (
        <div
          key={segment.id}
          title={segment.label}
          style={{ width: `${share * 100}%` }}
          className={clsx(
            'shrink-0 overflow-hidden transition-[width] duration-200 motion-reduce:transition-none',
            DISK_TONES[segment.tone],
            detailed && share >= MIN_SHARE_FOR_NAME && 'flex flex-col items-start justify-between px-2 py-2.5 text-[13px] leading-tight'
          )}
        >
          {detailed && share >= MIN_SHARE_FOR_NAME && (
            <>
              <span className="font-ui-semibold">{segment.label}</span>
              {share >= MIN_SHARE_FOR_SIZE && (
                <ByteSize bytes={segment.bytes} className={segment.tone === 'free' ? 'text-[22px] font-ui-semibold' : undefined} />
              )}
            </>
          )}
        </div>
      );
    })}
  </div>
);
