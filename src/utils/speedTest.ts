import type { SpeedTestNetworkInfo, SpeedTestResult } from '../types';

const SERVER = 'https://speed.cloudflare.com';
const PINGS = 4;
const DOWNLOAD_BYTES = 25 * 1024 * 1024;
const DOWNLOAD_LIMIT_MS = 7000;
const SAMPLE_MS = 80;
const UPLOAD_BYTES = [0.5, 1.5, 3, 4].map((megabytes) => megabytes * 1024 * 1024);

export type SpeedTestStage = 'ping' | 'download' | 'upload';

interface SpeedTestOptions {
  signal: AbortSignal;
  /** Called with the latest reading: milliseconds for `ping`, Mbps for the others. */
  onReading: (stage: SpeedTestStage, value: number | null) => void;
}

const toMbps = (bytes: number, ms: number) => (bytes * 8) / (ms * 1000);
const round = (value: number) => Number(value.toFixed(1));
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Averages the faster samples: the first ones are low while the connection speeds up. */
function averageWithoutSlowest(samples: number[], share: number): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return average(sorted.slice(Math.floor(sorted.length * share)));
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(`${SERVER}${path}`, { cache: 'no-store', ...init });
  if (!response.ok) throw new Error(`The speed test server answered ${response.status}`);
  return response;
}

/**
 * Where the connection comes out. Extra to the test, so what cannot be read is left out.
 * The server refuses its fuller `/meta` answer to the installed app; this one is open to everyone.
 */
async function readNetworkInfo(signal: AbortSignal): Promise<SpeedTestNetworkInfo> {
  try {
    const response = await request('/cdn-cgi/trace', { signal });
    const lines = (await response.text()).split('\n');
    const read = (key: string) => lines.find((line) => line.startsWith(`${key}=`))?.slice(key.length + 1);
    return { ip: read('ip'), country: read('loc'), colo: read('colo') };
  } catch (err) {
    console.warn('Could not read the network details:', err);
    return {};
  }
}

async function measurePing({ signal, onReading }: SpeedTestOptions) {
  const times: number[] = [];
  for (let i = 0; i < PINGS; i++) {
    const start = performance.now();
    await request(`/__down?bytes=0&t=${Date.now()}-${i}`, { signal });
    times.push(performance.now() - start);
    onReading('ping', Math.round(Math.min(...times)));
  }
  const mean = average(times);
  return {
    pingMs: Math.round(Math.min(...times)),
    jitterMs: Math.round(average(times.map((time) => Math.abs(time - mean)))),
  };
}

async function measureDownload({ signal, onReading }: SpeedTestOptions) {
  const start = performance.now();
  const response = await request(`/__down?bytes=${DOWNLOAD_BYTES}&t=${Date.now()}`, { signal });
  if (!response.body) throw new Error('The speed test server sent no data');

  const reader = response.body.getReader();
  const samples: number[] = [];
  let received = 0;
  let sampledAt = start;
  let sampledBytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.length;
    const now = performance.now();
    if (now - sampledAt >= SAMPLE_MS) {
      const reading = 0.4 * toMbps(received - sampledBytes, now - sampledAt) + 0.6 * toMbps(received, now - start);
      samples.push(reading);
      onReading('download', round(reading));
      sampledAt = now;
      sampledBytes = received;
    }
    if (now - start > DOWNLOAD_LIMIT_MS) {
      await reader.cancel();
      break;
    }
  }
  if (received === 0) throw new Error('The speed test server sent no data');
  // A very fast connection can finish before the first sample.
  if (samples.length === 0) samples.push(toMbps(received, performance.now() - start));
  return { downloadMbps: round(averageWithoutSlowest(samples, 0.3)), peakDownloadMbps: round(Math.max(...samples)) };
}

async function measureUpload({ signal, onReading }: SpeedTestOptions) {
  const samples: number[] = [];
  for (const size of UPLOAD_BYTES) {
    const start = performance.now();
    await request('/__up', { method: 'POST', body: new Uint8Array(size), signal });
    const reading = toMbps(size, performance.now() - start);
    samples.push(reading);
    onReading('upload', round(reading));
  }
  return { uploadMbps: round(averageWithoutSlowest(samples, 0.2)), peakUploadMbps: round(Math.max(...samples)) };
}

/** Measures the connection. Rejects when any part cannot be measured: it never fills in a number. */
export async function runSpeedTest(options: SpeedTestOptions): Promise<SpeedTestResult> {
  options.onReading('ping', null);
  const networkInfo = await readNetworkInfo(options.signal);
  const ping = await measurePing(options);
  options.onReading('download', null);
  const download = await measureDownload(options);
  options.onReading('upload', null);
  const upload = await measureUpload(options);
  return { ...ping, ...download, ...upload, networkInfo, testedAt: Date.now() };
}
