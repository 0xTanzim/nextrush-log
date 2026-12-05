# Migration Guide

`@nextrush/log` follows Semantic Versioning. The 1.0 release keeps the public surface
introduced in 0.3.0; only documented exports and behavior are covered by the stability
commitment.

## 0.4.x → 1.0.0

**No API changes.** 1.0.0 marks the documented API stable and consolidates the 0.4.0
performance work. Upgrade directly:

```bash
npm i @nextrush/log@1
```

If you import only documented exports from the four entry points, no code changes are
required.

## 0.3.x → 0.4.0

**No API changes.** 0.4.0 is a performance and hardening release. Drop-in upgrade.

## 0.2.x → 0.3.0

0.3.0 was a breaking release that removed internal plumbing from the public barrels and
deleted redundant aliases. The table below maps the removed names to their replacement.

### Removed aliases and constructors

| Removed                                 | Use instead                               |
| --------------------------------------- | ----------------------------------------- |
| `logger` (bare alias)                   | `log`                                     |
| `scopedLogger`                          | `createLogger(name)`                      |
| `new Logger(...)`                       | `createLogger(name)`                      |
| `createConsoleTransport()`              | Console output is built into every logger |
| `createPredicateTransport()`            | `createFilteredTransport()`               |
| `createNamespaceRateLimitedTransport()` | `createRateLimitedTransport()`            |
| `@nextrush/log/context` entry point     | Import from `@nextrush/log`               |

### Removed config mutators

Use one `configure({ ... })` call with the equivalent field:

| Removed                                      | Use instead                            |
| -------------------------------------------- | -------------------------------------- |
| `setGlobalLevel(level)`                      | `configure({ minLevel: level })`       |
| `clearGlobalLevel()`                         | `configure({ minLevel: undefined })`   |
| `enableLogging()` / `disableLogging()`       | `configure({ enabled: true / false })` |
| `enableNamespaces()` / `disableNamespaces()` | `configure({ namespaces: [...] })`     |
| `clearGlobalTransports()`                    | `configure({ transports: [] })`        |
| `resetGlobalConfig()`                        | `configure({})`                        |
| `configureFromEnv()`                         | `configure({ env: ... })`              |

### Removed internal helpers

These were never intended for direct consumer use. They remain available internally but
are no longer exported from the public entry points. If you relied on one, open an issue
describing the use case.

`shouldLog`, `compareLevels`, `stricterMinLevel`, `parseLogLevel`, `isValidLogLevel`,
`LOG_LEVELS`, `LOG_LEVEL_PRIORITY`, `safeSerialize`, `sanitizeContext`, `shouldRedact`,
`mergeSensitiveKeys`, `containsSensitivePattern`, `redactSensitiveValues`,
`serializeError`, `isError`, `DEFAULT_SENSITIVE_KEYS`, `detectRuntime`, `getRuntime`,
`getEnvVar`, `getProcessId`, `isProductionBuild`, `formatJSON`, `formatPrettyJSON`,
`formatPrettyTerminal`, `formatTimestamp`, `formatPrettyTimestamp`, `getTime`,
`onConfigChange`, `isNamespaceEnabled`, `getGlobalConfig`, `createConfigStore`.

### Options

| Removed               | Behavior                                                                   |
| --------------------- | -------------------------------------------------------------------------- |
| `timestamps`          | Every entry is always timestamped; the option never had an effect          |
| `Logger` class export | `Logger` is now a type-only export; create instances with `createLogger()` |

### Codemod hints

Search your codebase for the names above:

```bash
rg "scopedLogger|createConsoleTransport|createPredicateTransport|new Logger\\("
rg "setGlobalLevel|clearGlobalLevel|resetGlobalConfig|configureFromEnv"
```

Replace each call with the equivalent from the table, then run your type check — the
remaining imports that fail are exactly the removed internal helpers.

See the [changelog](./changelog.md) for the full release-by-release history.
