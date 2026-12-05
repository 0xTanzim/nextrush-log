import type { LogContext } from '../types/index.js';

export interface ParsedLogArgs {
  message: string;
  data: LogContext;
  hasData: boolean;
  error: Error | undefined;
}

function mergeDataSafely(data: LogContext, arg: LogContext): boolean {
  const keys = Object.keys(arg);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    try {
      data[key] = arg[key];
    } catch {
      data[key] = '[Unreadable Property]';
    }
  }
  return keys.length > 0;
}

export function parseLogArgs(args: unknown[]): ParsedLogArgs {
  if (args.length === 1) {
    const arg0 = args[0];
    if (typeof arg0 === 'string') {
      return {
        message: arg0 || 'Empty log',
        data: {},
        hasData: false,
        error: undefined,
      };
    }
  }

  let message = '';
  const data: LogContext = {};
  let hasData = false;
  let error: Error | undefined;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg instanceof Error) {
      error = arg;
      if (!message) message = arg.message;
    } else if (typeof arg === 'string') {
      message = message ? `${message} ${arg}` : arg;
    } else if (arg !== null && typeof arg === 'object') {
      if (mergeDataSafely(data, arg as LogContext)) {
        hasData = true;
      }
    } else if (
      typeof arg === 'number' ||
      typeof arg === 'boolean' ||
      typeof arg === 'bigint'
    ) {
      const argStr = String(arg);
      message = message ? `${message} ${argStr}` : argStr;
    }
  }

  if (!message && hasData) {
    message = 'Log data';
  }
  if (!message && error) {
    message = error.message;
  }
  if (!message) {
    message = 'Empty log';
  }

  return { message, data, hasData, error };
}
