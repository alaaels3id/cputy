export interface MemoryUse {
  wiredBytes: number;
  activeBytes: number;
  compressedBytes: number;
}

/**
 * Reads the output of macOS's `vm_stat`. It counts pages, and its first line gives their size:
 * 16384 bytes on Apple silicon, 4096 on Intel.
 */
export function parseVmStat(output: string): MemoryUse {
  const pageSize = Number(/page size of (\d+) bytes/.exec(output)?.[1] ?? 4096);
  const bytesOf = (label: string) => Number(new RegExp(`^${label}:\\s+(\\d+)`, 'm').exec(output)?.[1] ?? 0) * pageSize;
  return {
    wiredBytes: bytesOf('Pages wired down'),
    activeBytes: bytesOf('Pages active'),
    compressedBytes: bytesOf('Pages occupied by compressor'),
  };
}
