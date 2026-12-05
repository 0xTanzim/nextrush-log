# Changelog

All notable changes to `@nextrush/log` are documented here.

## 1.0.0

### Major Changes

- **v1.0.0 — stable public API.** This release marks the documented API as stable under Semantic Versioning: no breaking change to a documented export or behavior ships without a major version bump.
  
  There are **no API changes from 0.4.0**. v1.0.0 consolidates the 0.3.0 surface minimization and the 0.4.0 performance and hardening work into a stable contract:
  
  - Public surface stays small and deliberate: 11 exports from `@nextrush/log`, plus `/browser`, `/react`, and `/testing`.
  - Zero runtime dependencies and identical behavior across Node, Bun, Deno, edge runtimes, browsers, and React.
  - Production safety defaults: redaction stays ON when the runtime environment cannot be detected, log-injection sanitization is applied before output, and a logging failure never propagates into the caller.
  - The 0.4.0 performance overhaul (compiled redaction matcher, zero-clone child loggers, allocation-free hot paths) is included.
  - Packaging is unchanged: ESM + CJS with bundled `.d.ts` / `.d.cts`, `engines.node >= 18`.
  
  See `CHANGELOG.md` for the complete release history and the 0.3.0 migration list.

## 0.4.0

### Minor Changes

- ### Performance Engineering & Runtime Optimization (v0.4.0)
  
  Major internal performance overhaul across redaction, serialization, derived logger creation, config stability, and async context propagation while keeping the public API surface and universal runtime compatibility (`Node`, `Bun`, `Deno`, `Edge`, `Browser`, `React`) 100% intact.
  
  #### Key Changes
  - **$O(T)$ Compiled Redaction Engine (`src/serializer/redaction.ts`, `collections.ts`, `error.ts`):**
    - Replaced the per-key $O(K \times S)$ `RegExp` tokenization loop across 73+ sensitive keys with a pre-compiled `CompiledRedactionMatcher` (`exactKeys`, `singleTokens`, `phraseSet`) and a bounded `2048`-entry decision cache.
    - Added a zero-allocation `[a-z0-9]` ASCII fast path and single-pass char-code key tokenizer.
    - Added a fast digit-count pre-screen (`hasEnoughDigitsForPattern`) in `redactSensitiveValues` and `containsSensitivePattern` to skip global regex scans on clean strings.
    - Returned `DEFAULT_SENSITIVE_KEYS` directly in `mergeSensitiveKeys([])` without rebuilding `Set`/`Array`.
  - **Zero-Clone Derived Loggers & Monomorphic Config (`src/core/logger.ts`, `config-store.ts`):**
    - Added `DerivedLoggerInit` fast path for `child()`, `withCorrelationId()`, and `withMetadata()`, sharing immutable `sensitiveKeys`, `redactionMatcher`, `envBaselineMin`, and `env` while isolating `transports` via shallow copy.
    - Eliminated `delete config.minLevel` in `ConfigStore.clearGlobalLevel()` and initialized `minLevel: undefined` in `freshConfig()` to prevent V8 HiddenClass deoptimizations (`dependent field type constness changed`).
    - Inlined the default `['*']` namespace check in `checkShouldLog()`.
  - **Zero-Allocation Serialization & Hot-Path Cleanup (`src/core/logger.ts`, `parse-log-args.ts`, `serialize.ts`, `collections.ts`, `time.ts`, `pretty.ts`, `console-method.ts`, `runtime/index.ts`, `context/`):**
    - Reused a per-`Logger` `SerializationOptions` + `WeakSet` instance (with `serializingInUse` re-entrancy guard) and embedded `matcher` directly on `SerializationOptions`.
    - Added fast paths in `Logger.log()` for 1-arg `(string)` and 2-arg `(string, plainObject)` calls to bypass intermediate `parseLogArgs()` `{ data: {} }` copies, and passed `asyncMeta` directly without `{ ...asyncMeta }` when no extra metadata exists.
    - Inlined finite `number`, `boolean`, and `null` handling in `serializePlainObject()`, deferred `WeakSet.add`/`delete` on `depth === 0` plain objects until nested object recursion, and mutated/restored `options.depth` in `try/finally`.
    - Added second-bucket/same-millisecond ISO timestamp caching (`formatEpochMsIso`), removed `new Date(entry.timestamp)` round-trips in `formatPrettyTerminal()`, cached `process.pid`, removed per-call `.bind(console)` in `writeToConsole()`, and prioritized `process.getBuiltinModule?.('node:async_hooks')` for ESM `AsyncLocalStorage` loading.
  
  #### Measured Achievements (`taskset -c 0`, `dist/index.js`, `5`-run medians)
  - **`prod_data_redact` (`10k`, 5 keys, `redact: true`):** Node `v26.12.1` `1,533.17 ms -> 6.67 ms` (**229x faster**, `-99.56%`); Bun `1.4.5` `811.36 ms -> 11.79 ms` (**68.8x faster**).
  - **`with_correlation_disabled` (`20k`):** Node `70.84 ms -> 1.30 ms` (**54.5x faster**); Bun `93.77 ms -> 2.60 ms` (**36.1x faster**).
  - **`prod_simple` (`20k`):** Node `24.63 ms -> 2.46 ms` (**10.0x faster**); Bun `12.00 ms -> 6.85 ms` (**1.75x faster**).
  - **`prod_json_stringify` (`10k`, 4 keys):** Node `1,524.27 ms -> 12.72 ms` (**120x faster**); Bun `803.98 ms -> 11.08 ms` (**72.6x faster**).
  - **`run_with_context` (`20k`):** Node `45.60 ms -> 17.00 ms` (**2.68x faster**); Bun `31.89 ms -> 6.26 ms` (**5.1x faster**).
  - **Verification:** `10/10` test files (`306/306` tests), `typecheck` (`54/54` files, `0` errors), and `oxlint --type-aware` (`0` warnings/errors) all pass.

## [0.3.0] — 2026-07-06

Full architecture and correctness remediation driven by an internal audit
(see `REPORT.md`). **This is a breaking release.**

### Breaking changes

- **Main entry (`@nextrush/log`) surface minimized from 76 exports to ~20.**
  Internal plumbing that was never meant to be imported directly by
  consumers has been removed from the main barrel. It is still used
  internally by the package; if you genuinely need one of these, open an
  issue describing your use case.
  - Removed: `shouldLog`, `compareLevels`, `stricterMinLevel`, `parseLogLevel`,
    `isValidLogLevel`, `LOG_LEVELS`, `LOG_LEVEL_PRIORITY`, `safeSerialize`,
    `sanitizeContext`, `shouldRedact`, `mergeSensitiveKeys`,
    `containsSensitivePattern`, `redactSensitiveValues`, `serializeError`,
    `isError`, `DEFAULT_SENSITIVE_KEYS`, `detectRuntime`, `getRuntime`,
    `getEnvVar`, `getProcessId`, `isProductionBuild`, `formatJSON`,
    `formatPrettyJSON`, `formatPrettyTerminal`, `formatTimestamp`,
    `formatPrettyTimestamp`, `getTime`, `onConfigChange`,
    `isNamespaceEnabled`, `getGlobalConfig`, `createConfigStore`.
- **Removed redundant logger-acquisition aliases.** `logger` (bare alias of
  the same singleton `log` already is) and `scopedLogger` (pure alias of
  `createLogger`) are gone. **Migration:** use `log` or `createLogger(name)`.
- **`Logger` is now a type-only export.** `new Logger(...)` is no longer
  supported from the public API. **Migration:** use `createLogger(name)`.
- **Removed `createConsoleTransport`.** It caused every log line to print
  twice when added via `addTransport`, because console output is already
  built into every `Logger`. There is no replacement — console output
  happens automatically.
- **Removed `createPredicateTransport`** (redundant with
  `createFilteredTransport`) and **`createNamespaceRateLimitedTransport`**
  (redundant with `createRateLimitedTransport`, which already accepts a
  namespace option internally). **Migration:** use `createFilteredTransport`
  and `createRateLimitedTransport` respectively.
- **Removed 8 single-field config mutators**: `clearGlobalLevel`,
  `clearGlobalTransports`, `enableLogging`, `enableNamespaces`,
  `disableNamespaces`, `setGlobalLevel`, `configureFromEnv`,
  `resetGlobalConfig`. **Migration:** use `configure({ ... })` with the
  equivalent field(s) — it already supported all of this.
- **Removed the `./context` package entry point.** Every symbol it exported
  was already re-exported from the main entry; import from `@nextrush/log`
  instead of `@nextrush/log/context`.
- **Removed the dead `timestamps` option** on `LoggerOptions`. It was
  assigned but never read — setting it never had any effect. Every log
  entry is always timestamped; there is nothing to configure.

### Fixed (correctness & production-safety)

- **Critical:** async-context correlation ID / metadata could bleed across
  concurrent requests on any runtime without `AsyncLocalStorage` (browser,
  edge, Deno, or ESM-Node where the old `require()`-based load silently
  failed). Context propagation now loads `async_hooks` correctly under ESM
  and no longer relies on a shared mutable fallback for concurrent state.
- Logging could throw and crash the caller if a logged value had a
  throwing getter. `log()` is now wrapped so an internal failure falls back
  to a `console.error` line instead of propagating into your code.
- Secrets attached directly to an `Error` object (e.g. `err.token = ...`)
  bypassed key-based redaction. They are now redacted the same as plain
  object keys.
- A shared (non-circular) object reference passed twice in one log call was
  incorrectly rendered as `[Circular Reference]`, silently losing data.
- Log messages were not sanitized before being written to the terminal or
  browser console, allowing embedded newlines/ANSI escapes to forge fake
  log lines, and allowing `%c`/`%s` in a message to corrupt the browser
  console's format-string arguments.
- Every `Logger` instance subscribed to a process-wide config-change
  listener that was only ever cleaned up by calling `dispose()` — which no
  documented usage pattern did. Config is now read live at log time
  instead, so there is nothing to leak and `dispose()` is a safe no-op.
- The two Error serializers (used depending on whether an error was passed
  positionally or nested inside a data object) produced different, lossy
  output for the same input. There is now one serializer used everywhere.
- `shouldRedact`'s substring matching over-redacted unrelated fields
  (`primaryKey`, `passport`, `author`, `wildcard`, ...). It now matches on
  whole tokens.
- `@nextrush/log/testing`'s mock logger parsed arguments differently from
  the real `Logger`, so a test could pass against the mock while
  production behaved differently. Both now share one implementation.

### Internal

- `Logger` (previously a 568-line, 25-method god class) is now a thin
  facade delegating to pure, independently-tested collaborators
  (`parseLogArgs`, `resolveLoggerOptions`, `deriveChildOptions`,
  `executeTransports`).
- Global config (`src/core/config.ts`) is now backed by an injectable
  `createConfigStore()` factory internally; the existing `configure()` /
  `disableLogging()` / etc. functions are thin wrappers over one default
  store, preserving 100% of their existing behavior.
- Added test coverage for `@nextrush/log/testing` (previously untested) and
  for the minimized public API surface.

## [0.2.5] and earlier

See git history.
