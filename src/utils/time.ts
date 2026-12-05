/**
 * Timestamp formatting utilities
 */

let lastTimestampMs = -1;
let lastTimestampIso = '';
let lastSec = -1;
let lastSecPrefix = '';

const THREE_DIGITS = Array.from({ length: 1000 }, (_, i) =>
  i < 10 ? `00${i}` : i < 100 ? `0${i}` : String(i),
);

export function formatEpochMsIso(ms: number): string {
  if (!Number.isFinite(ms)) {
    return new Date(ms).toISOString();
  }
  if (ms === lastTimestampMs) {
    return lastTimestampIso;
  }
  const sec = Math.floor(ms / 1000);
  if (sec !== lastSec) {
    const iso = new Date(ms).toISOString();
    lastSec = sec;
    lastSecPrefix = iso.slice(0, 20);
    lastTimestampMs = ms;
    lastTimestampIso = iso;
    return iso;
  }
  const subMs = ms - sec * 1000;
  const iso = `${lastSecPrefix}${THREE_DIGITS[subMs]!}Z`;
  lastTimestampMs = ms;
  lastTimestampIso = iso;
  return iso;
}

export function formatTimestamp(date: Date): string {
  return formatEpochMsIso(date.getTime());
}

export function formatPrettyTimestamp(date: Date): string {
  return formatEpochMsIso(date.getTime()).replace('T', ' ').slice(0, -1);
}

export function now(): string {
  return formatEpochMsIso(Date.now());
}

export function getTime(): number {
  if (
    typeof performance !== 'undefined' &&
    typeof performance.now === 'function'
  ) {
    return performance.now();
  }
  return Date.now();
}
