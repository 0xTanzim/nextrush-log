# Benchmarks

Numbers on this page come from the repository's own benchmark script, run against the
built `dist/` output. They measure the **core log path with console output disabled**
(`silent: true`); transport I/O and pretty-printing are excluded so the numbers describe
serialization, redaction, context propagation, and entry construction.

## Run it yourself

```bash
pnpm build
node scripts/bench.mjs
bun scripts/bench.mjs
```

Each scenario warms up, calibrates its iteration count to a ~250 ms sample, then reports
the median of five samples. Timings are machine-dependent; treat them as a relative
comparison, not a guarantee for your workload.

## Current results

| Scenario                                         | Node `v26.12.1` |     Bun `1.4.5` |
| ------------------------------------------------ | --------------: | --------------: |
| `prod_simple` — info with a small object         | 2,327,930 ops/s | 3,711,599 ops/s |
| `prod_data_redact` — login payload, redaction on | 2,163,455 ops/s | 3,024,283 ops/s |
| `child_logger` — `child()` per call              | 1,478,339 ops/s | 1,734,731 ops/s |
| `run_with_context` — correlation ID per call     | 1,349,045 ops/s | 3,216,143 ops/s |

## 0.4.0 before / after

The 0.4.0 release replaced the per-key regex scan with a compiled redaction matcher,
removed allocations from child-logger derivation, and added allocation-free fast paths
to serialization. These are the numbers recorded during that work:

| Scenario                            | Node before → after               | Bun before → after               |
| ----------------------------------- | --------------------------------- | -------------------------------- |
| `prod_data_redact` (10k, 5 keys)    | 1,533.17 ms → 6.67 ms (**229×**)  | 811.36 ms → 11.79 ms (**68.8×**) |
| `prod_json_stringify` (10k, 4 keys) | 1,524.27 ms → 12.72 ms (**120×**) | 803.98 ms → 11.08 ms (**72.6×**) |
| `with_correlation_disabled` (20k)   | 70.84 ms → 1.30 ms (**54.5×**)    | 93.77 ms → 2.60 ms (**36.1×**)   |
| `prod_simple` (20k)                 | 24.63 ms → 2.46 ms (**10×**)      | 12.00 ms → 6.85 ms (**1.75×**)   |
| `run_with_context` (20k)            | 45.60 ms → 17.00 ms (**2.68×**)   | 31.89 ms → 6.26 ms (**5.1×**)    |

The before/after harness required the pre-0.4.0 implementation, so it is not part of the
repository. The recorded figures are preserved in the [changelog](./changelog.md).

## What changed

- **Compiled redaction matcher.** Exact keys, single tokens, and phrases are compiled once
  per logger instead of scanning 70+ keys with a regular expression per field.
- **Zero-clone child loggers.** `child()`, `withCorrelationId()`, and `withMetadata()` share
  immutable config and only copy the transports array.
- **Bounded serialization.** A per-logger `SerializationOptions` + `WeakSet` is reused with a
  re-entrancy guard, and 1-argument / 2-argument log calls bypass intermediate object copies.
- **Cached timestamps.** ISO formatting reuses the last millisecond bucket instead of
  constructing a `Date` per entry.

## Caveats

- Microbenchmarks are synthetic. Measure your own payload shape, log volume, and transport
  before making capacity decisions.
- `silent: true` removes the console write; a real terminal or JSON transport adds I/O cost.
- Results vary with CPU, Node/Bun version, and background load.
