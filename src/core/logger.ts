/**
 * Core Logger class
 *
 * A thin facade over extracted collaborators (option resolution, argument
 * parsing, transport pipeline) — see REPORT.md ARCH-1. Reads global config
 * live on every call instead of caching + subscribing (REPORT.md SAFE-5):
 * a per-instance `onConfigChange` subscription meant every logger had to be
 * `dispose()`d or it leaked forever, which nothing in the documented API
 * ever did. A plain object read has no such cost.
 */

import { getAsyncContext } from '../context/index.js';
import { getProcessId, getRuntime } from '../runtime/index.js';
import {
  type CompiledRedactionMatcher,
  createSerializationOptions,
  getRedactionMatcher,
  mergeSensitiveKeys,
  safeSerialize,
  sanitizeContext,
  serializeError,
} from '../serializer/index.js';
import { outputToConsole } from '../transport/console.js';
import type {
  ILogger,
  LogContext,
  LogEntry,
  LoggerOptions,
  LogLevel,
  LogTransport,
  ResolvedLoggerOptions,
  SerializationOptions,
  Timer,
} from '../types/index.js';
import { formatEpochMsIso, getTime } from '../utils/time.js';
import {
  getGlobalConfig,
  type GlobalLoggerConfig,
  isNamespaceEnabled,
} from './config.js';
import { shouldLog as shouldLogLevel, stricterMinLevel } from './levels.js';
import { parseLogArgs } from './parse-log-args.js';
import { deriveChildOptions, resolveLoggerOptions } from './resolve-options.js';
import { executeTransports } from './transport-pipeline.js';

/**
 * Core Logger class
 *
 * @example
 * ```ts
 * const logger = new Logger('MyService');
 * logger.info('Server started', { port: 3000 });
 * logger.error('Failed to connect', new Error('Connection refused'));
 * ```
 */
interface DerivedLoggerInit {
  resolved: ResolvedLoggerOptions;
  sensitiveKeys: string[];
  redactionMatcher: CompiledRedactionMatcher;
  explicitUserMin: LogLevel | undefined;
  envBaselineMin: LogLevel;
  hasOptionsMetadata: boolean;
}

export class Logger implements ILogger {
  private readonly context: string;
  private options: ResolvedLoggerOptions;
  private readonly sensitiveKeys: string[];
  private readonly redactionMatcher: CompiledRedactionMatcher;
  private readonly hasOptionsMetadata: boolean;
  private sharedSerializationOptions: SerializationOptions | undefined;
  private serializingInUse = false;
  /**
   * Per-instance level from constructor or `setLevel` only (undefined = use global defaults + env floor).
   * Not the same as resolved `this.options.minLevel` when that was only from global defaults.
   */
  private explicitUserMin: LogLevel | undefined;
  /** Environment baseline (dev/test vs prod) fixed at construction */
  private readonly envBaselineMin: LogLevel;

  constructor(
    context: string,
    options: LoggerOptions = {},
    derived?: DerivedLoggerInit,
  ) {
    if (derived !== undefined) {
      this.context = context;
      this.options = derived.resolved;
      this.sensitiveKeys = derived.sensitiveKeys;
      this.redactionMatcher = derived.redactionMatcher;
      this.hasOptionsMetadata = derived.hasOptionsMetadata;
      this.sharedSerializationOptions = undefined;
      this.explicitUserMin = derived.explicitUserMin;
      this.envBaselineMin = derived.envBaselineMin;
      return;
    }

    this.context = sanitizeContext(context);
    this.explicitUserMin = options.minLevel;

    const { resolved, envBaselineMin } = resolveLoggerOptions({
      options,
      explicitUserMin: this.explicitUserMin,
      globalConfig: getGlobalConfig(),
      runtimeSupportsColors: getRuntime().supportsColors,
    });
    this.options = resolved;
    this.envBaselineMin = envBaselineMin;
    this.sensitiveKeys = mergeSensitiveKeys(this.options.sensitiveKeys);
    this.redactionMatcher = getRedactionMatcher(this.sensitiveKeys);
    this.hasOptionsMetadata = Object.keys(this.options.metadata).length > 0;
    this.sharedSerializationOptions = undefined;
  }

  private checkShouldLog(
    level: LogLevel,
    g: Readonly<GlobalLoggerConfig>,
  ): boolean {
    if (!g.enabled) return false;
    if (
      g.disabledNamespaces.length > 0 ||
      g.enabledNamespaces.length !== 1 ||
      g.enabledNamespaces[0] !== '*'
    ) {
      if (!isNamespaceEnabled(this.context)) return false;
    }

    const floor =
      this.explicitUserMin ?? g.defaults.minLevel ?? this.envBaselineMin;
    const effectiveMin =
      g.minLevel === undefined ? floor : stricterMinLevel(g.minLevel, floor);

    if (!shouldLogLevel(level, effectiveMin)) return false;
    if (g.silent) return false;

    if (level === 'trace' || level === 'debug') {
      const isDev = this.options.env !== 'production';
      if (!isDev && Math.random() > this.options.samplingRate) {
        return false;
      }
    }

    return true;
  }

  private shouldLog(level: LogLevel): boolean {
    return this.checkShouldLog(level, getGlobalConfig());
  }

  private getSerializationOptions(): SerializationOptions {
    return createSerializationOptions({
      maxDepth: this.options.maxDepth,
      maxStringLength: this.options.maxStringLength,
      maxArrayLength: this.options.maxArrayLength,
      sensitiveKeys: this.sensitiveKeys,
      redact: this.options.redact,
      matcher: this.redactionMatcher,
    });
  }

  private acquireSerializationOptions(): {
    opts: SerializationOptions;
    isShared: boolean;
  } {
    if (!this.serializingInUse) {
      this.serializingInUse = true;
      let shared = this.sharedSerializationOptions;
      if (shared === undefined) {
        shared = this.getSerializationOptions();
        this.sharedSerializationOptions = shared;
      } else {
        shared.depth = 0;
      }
      return { opts: shared, isShared: true };
    }
    return { opts: this.getSerializationOptions(), isShared: false };
  }

  private buildEntry(level: LogLevel, message: string): LogEntry {
    const timestamp = formatEpochMsIso(Date.now());
    const runtime = getRuntime().environment;
    const pid = getProcessId();
    if (pid !== undefined) {
      return {
        timestamp,
        level,
        context: this.context,
        message,
        runtime,
        pid,
      };
    }
    return {
      timestamp,
      level,
      context: this.context,
      message,
      runtime,
    };
  }

  private emit(
    entry: LogEntry,
    globalTransports: readonly LogTransport[],
  ): void {
    if (!this.options.silent) {
      outputToConsole(
        entry,
        this.options.pretty,
        this.options.colors,
        getRuntime().isBrowser,
      );
    }
    executeTransports(entry, globalTransports, this.options.transports);
  }

  private log(level: LogLevel, ...args: unknown[]): void {
    try {
      const globalConfig = getGlobalConfig();
      if (!this.checkShouldLog(level, globalConfig)) return;

      const asyncContext = getAsyncContext();
      const asyncMeta = asyncContext?.metadata;
      const hasAsyncMeta =
        asyncMeta !== undefined && Object.keys(asyncMeta).length > 0;
      const correlationId =
        this.options.correlationId ?? asyncContext?.correlationId;

      const argCount = args.length;
      if (
        argCount === 1 &&
        typeof args[0] === 'string' &&
        !this.hasOptionsMetadata &&
        !hasAsyncMeta
      ) {
        const entry = this.buildEntry(level, args[0] || 'Empty log');
        if (correlationId) {
          entry.correlationId = correlationId;
        }
        this.emit(entry, globalConfig.transports);
        return;
      }

      if (
        argCount === 2 &&
        typeof args[0] === 'string' &&
        !this.hasOptionsMetadata &&
        !hasAsyncMeta
      ) {
        const arg1 = args[1];
        if (
          arg1 !== null &&
          typeof arg1 === 'object' &&
          !Array.isArray(arg1) &&
          !(arg1 instanceof Error)
        ) {
          const proto = Object.getPrototypeOf(arg1) as object | null;
          if (proto === Object.prototype || proto === null) {
            const entry = this.buildEntry(level, args[0] || 'Empty log');
            if (correlationId) {
              entry.correlationId = correlationId;
            }
            const { opts, isShared } = this.acquireSerializationOptions();
            try {
              const serialized = safeSerialize(arg1, opts) as LogContext;
              if (Object.keys(serialized).length > 0) {
                entry.data = serialized;
              }
            } finally {
              if (isShared) this.serializingInUse = false;
            }
            this.emit(entry, globalConfig.transports);
            return;
          }
        }
      }

      const { message, data, hasData, error } = parseLogArgs(args);
      const entry = this.buildEntry(level, message);
      if (correlationId) {
        entry.correlationId = correlationId;
      }

      if (
        hasData ||
        this.hasOptionsMetadata ||
        hasAsyncMeta ||
        error !== undefined
      ) {
        const { opts, isShared } = this.acquireSerializationOptions();
        try {
          if (hasData || this.hasOptionsMetadata || hasAsyncMeta) {
            const sourceData =
              !this.hasOptionsMetadata && !hasAsyncMeta
                ? data
                : !hasData && !this.hasOptionsMetadata && hasAsyncMeta
                  ? asyncMeta
                  : {
                      ...asyncMeta,
                      ...(this.hasOptionsMetadata
                        ? this.options.metadata
                        : undefined),
                      ...(hasData ? data : undefined),
                    };
            entry.data = safeSerialize(sourceData, opts) as LogContext;
          }

          if (error !== undefined) {
            entry.error = serializeError(error, opts);
          }
        } finally {
          if (isShared) this.serializingInUse = false;
        }
      }

      this.emit(entry, globalConfig.transports);
    } catch (internalError) {
      console.error(
        `[@nextrush/log] internal logging failure (context="${this.context}", level="${level}"):`,
        internalError,
      );
    }
  }

  /** Log at trace level (most verbose) */
  trace(...args: unknown[]): void {
    this.log('trace', ...args);
  }

  /** Log at debug level */
  debug(...args: unknown[]): void {
    this.log('debug', ...args);
  }

  /** Log at info level */
  info(...args: unknown[]): void {
    this.log('info', ...args);
  }

  /** Log at warn level */
  warn(...args: unknown[]): void {
    this.log('warn', ...args);
  }

  /** Log at error level */
  error(...args: unknown[]): void {
    this.log('error', ...args);
  }

  /** Log at fatal level (most severe) */
  fatal(...args: unknown[]): void {
    this.log('fatal', ...args);
  }

  /**
   * Create a timer for performance measurement
   *
   * @example
   * ```ts
   * const timer = logger.time('database-query');
   * await db.query(...);
   * timer.end('Query completed', { rows: result.length });
   * ```
   */
  time(label?: string): Timer {
    const start = getTime();
    const timerLabel = label ?? 'Timer';

    return {
      elapsed: () => getTime() - start,
      end: (message?: string, context?: LogContext) => {
        const duration = getTime() - start;

        try {
          const entry = this.buildEntry(
            'debug',
            message ?? `${timerLabel} completed`,
          );
          entry.performance = { duration };

          if (context) {
            entry.data = safeSerialize(
              context,
              this.getSerializationOptions(),
            ) as LogContext;
          }
          if (this.options.correlationId) {
            entry.correlationId = this.options.correlationId;
          }

          if (this.shouldLog('debug')) {
            this.emit(entry, getGlobalConfig().transports);
          }
        } catch (internalError) {
          console.error(
            `[@nextrush/log] internal timer failure (context="${this.context}"):`,
            internalError,
          );
        }

        return duration;
      },
    };
  }

  /**
   * Create a child logger with extended context
   *
   * @example
   * ```ts
   * const childLogger = logger.child('database');
   * // Logs will have context "MyService:database"
   * ```
   */
  child(additionalContext: string, options?: Partial<LoggerOptions>): Logger {
    const newContext = additionalContext
      ? `${this.context}:${sanitizeContext(additionalContext)}`
      : this.context;

    if (options === undefined) {
      const base = this.options;
      const resolved: ResolvedLoggerOptions = {
        minLevel: base.minLevel,
        pretty: base.pretty,
        colors: base.colors,
        transports: base.transports.length === 0 ? [] : base.transports.slice(),
        correlationId: base.correlationId,
        metadata: base.metadata,
        sensitiveKeys: base.sensitiveKeys,
        maxDepth: base.maxDepth,
        maxStringLength: base.maxStringLength,
        maxArrayLength: base.maxArrayLength,
        samplingRate: base.samplingRate,
        silent: base.silent,
        redact: base.redact,
        env: base.env,
      };
      return new Logger(newContext, undefined, {
        resolved,
        sensitiveKeys: this.sensitiveKeys,
        redactionMatcher: this.redactionMatcher,
        explicitUserMin: this.explicitUserMin,
        envBaselineMin: this.envBaselineMin,
        hasOptionsMetadata: this.hasOptionsMetadata,
      });
    }

    const hasCustomSensitive =
      options.sensitiveKeys !== undefined && options.sensitiveKeys.length > 0;
    if (options.env === undefined && !hasCustomSensitive) {
      const base = this.options;
      const explicitMin = options.minLevel ?? this.explicitUserMin;
      const metadata =
        options.metadata !== undefined
          ? this.hasOptionsMetadata
            ? { ...base.metadata, ...options.metadata }
            : { ...options.metadata }
          : base.metadata;
      const resolved: ResolvedLoggerOptions = {
        minLevel: explicitMin ?? base.minLevel,
        pretty: options.pretty ?? base.pretty,
        colors: options.colors ?? base.colors,
        transports:
          options.transports ??
          (base.transports.length === 0 ? [] : base.transports.slice()),
        correlationId: options.correlationId ?? base.correlationId,
        metadata,
        sensitiveKeys: base.sensitiveKeys,
        maxDepth: options.maxDepth ?? base.maxDepth,
        maxStringLength: options.maxStringLength ?? base.maxStringLength,
        maxArrayLength: options.maxArrayLength ?? base.maxArrayLength,
        samplingRate: options.samplingRate ?? base.samplingRate,
        silent: options.silent ?? base.silent,
        redact: options.redact ?? base.redact,
        env: base.env,
      };
      return new Logger(newContext, undefined, {
        resolved,
        sensitiveKeys: this.sensitiveKeys,
        redactionMatcher: this.redactionMatcher,
        explicitUserMin: explicitMin,
        envBaselineMin: this.envBaselineMin,
        hasOptionsMetadata:
          options.metadata !== undefined
            ? Object.keys(metadata).length > 0
            : this.hasOptionsMetadata,
      });
    }

    const childOptions = deriveChildOptions(
      this.options,
      this.explicitUserMin,
      options,
    );
    return new Logger(newContext, childOptions);
  }

  /**
   * Create a child logger with a correlation ID
   */
  withCorrelationId(correlationId: string): Logger {
    const base = this.options;
    const resolved: ResolvedLoggerOptions = {
      minLevel: base.minLevel,
      pretty: base.pretty,
      colors: base.colors,
      transports: base.transports.length === 0 ? [] : base.transports.slice(),
      correlationId,
      metadata: base.metadata,
      sensitiveKeys: base.sensitiveKeys,
      maxDepth: base.maxDepth,
      maxStringLength: base.maxStringLength,
      maxArrayLength: base.maxArrayLength,
      samplingRate: base.samplingRate,
      silent: base.silent,
      redact: base.redact,
      env: base.env,
    };
    return new Logger(this.context, undefined, {
      resolved,
      sensitiveKeys: this.sensitiveKeys,
      redactionMatcher: this.redactionMatcher,
      explicitUserMin: this.explicitUserMin,
      envBaselineMin: this.envBaselineMin,
      hasOptionsMetadata: this.hasOptionsMetadata,
    });
  }

  /**
   * Create a child logger with additional metadata
   */
  withMetadata(metadata: LogContext): Logger {
    const base = this.options;
    const mergedMetadata = this.hasOptionsMetadata
      ? { ...base.metadata, ...metadata }
      : { ...metadata };
    const resolved: ResolvedLoggerOptions = {
      minLevel: base.minLevel,
      pretty: base.pretty,
      colors: base.colors,
      transports: base.transports.length === 0 ? [] : base.transports.slice(),
      correlationId: base.correlationId,
      metadata: mergedMetadata,
      sensitiveKeys: base.sensitiveKeys,
      maxDepth: base.maxDepth,
      maxStringLength: base.maxStringLength,
      maxArrayLength: base.maxArrayLength,
      samplingRate: base.samplingRate,
      silent: base.silent,
      redact: base.redact,
      env: base.env,
    };
    return new Logger(this.context, undefined, {
      resolved,
      sensitiveKeys: this.sensitiveKeys,
      redactionMatcher: this.redactionMatcher,
      explicitUserMin: this.explicitUserMin,
      envBaselineMin: this.envBaselineMin,
      hasOptionsMetadata: Object.keys(mergedMetadata).length > 0,
    });
  }

  /**
   * Add a transport to this logger
   */
  addTransport(transport: LogTransport): void {
    this.options.transports.push(transport);
  }

  /**
   * Get the current context
   */
  getContext(): string {
    return this.context;
  }

  /**
   * Get the current correlation ID
   */
  getCorrelationId(): string | undefined {
    return this.options.correlationId;
  }

  /**
   * Check if a level would be logged
   */
  isLevelEnabled(level: LogLevel): boolean {
    return this.shouldLog(level);
  }

  /**
   * Change the minimum log level at runtime
   */
  setLevel(level: LogLevel): void {
    this.explicitUserMin = level;
    this.options.minLevel = level;
  }

  /**
   * Flush all transports that support it.
   * This is a no-op for most transports, but batch transports may implement flush.
   */
  async flush(): Promise<void> {
    const flushPromises: Promise<void>[] = [];

    for (const transport of this.options.transports) {
      const maybeFlushable = transport as { flush?: () => Promise<void> };
      if (typeof maybeFlushable.flush === 'function') {
        flushPromises.push(maybeFlushable.flush());
      }
    }

    if (flushPromises.length > 0) {
      await Promise.all(flushPromises);
    }
  }

  /**
   * No-op kept for backward compatibility. Logger no longer subscribes to
   * any process-wide listener (SAFE-5), so there is nothing to clean up.
   * @deprecated Safe to stop calling — retained only so existing call sites don't break.
   */
  dispose(): void {
    // Intentionally empty — see class doc comment.
  }
}
