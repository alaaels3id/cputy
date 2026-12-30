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
            detailed && '@container'
          )}
        >
          {detailed && (
            // Shown by the segment's real width, not its share, so nothing is cut off in a small window.
            <div className="hidden h-full flex-col items-start justify-between px-2 py-2.5 text-[13px] leading-tight @min-[3.25rem]:flex">
              <span className="max-w-full overflow-hidden font-ui-semibold text-ellipsis">{segment.label}</span>
              <ByteSize
                bytes={segment.bytes}
                // The unit moves under the number when both do not fit on one line.
                className={clsx('whitespace-normal!', segment.tone === 'free' && 'text-[clamp(15px,35cqi-5px,22px)] leading-none font-ui-semibold')}
              />
            </div>
          )}
        </div>
      );
    })}
  </div>
);
