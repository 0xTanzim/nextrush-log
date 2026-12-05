import type { LogLevel } from '../types/index.js';

export function getConsoleMethod(
  level: LogLevel,
): (...args: unknown[]) => void {
  switch (level) {
    case 'trace':
      return console.log;
    case 'debug':
      return console.debug;
    case 'info':
      return console.info;
    case 'warn':
      return console.warn;
    case 'error':
    case 'fatal':
      return console.error;
    default:
      return console.log;
  }
}

export function writeToConsole(level: LogLevel, formatted: string): void {
  switch (level) {
    case 'debug':
      console.debug(formatted);
      return;
    case 'info':
      console.info(formatted);
      return;
    case 'warn':
      console.warn(formatted);
      return;
    case 'error':
    case 'fatal':
      console.error(formatted);
      return;
    case 'trace':
    default:
      console.log(formatted);
  }
}
