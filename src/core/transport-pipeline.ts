import type { LogEntry, LogTransport } from '../types/index.js';

function runTransport(entry: LogEntry, transport: LogTransport): void {
  try {
    const result = transport(entry);
    if (result instanceof Promise) {
      result.catch(() => {
        /* Intentionally ignored to prevent logging loops */
      });
    }
  } catch {
    // Intentionally ignored to prevent logging loops
  }
}

export function executeTransports(
  entry: LogEntry,
  globalTransports: readonly LogTransport[],
  instanceTransports: readonly LogTransport[],
): void {
  const gLen = globalTransports.length;
  for (let i = 0; i < gLen; i++) {
    runTransport(entry, globalTransports[i]!);
  }
  const iLen = instanceTransports.length;
  for (let i = 0; i < iLen; i++) {
    runTransport(entry, instanceTransports[i]!);
  }
}
