import { createLogger, runWithContext } from '../dist/index.js';

const SAMPLES = 5;
const TARGET_MS = 250;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function bench(name, fn) {
  for (let i = 0; i < 2_000; i++) fn(i);

  let iterations = 1_000;
  for (;;) {
    const start = performance.now();
    for (let i = 0; i < iterations; i++) fn(i);
    const elapsed = performance.now() - start;
    if (elapsed >= TARGET_MS || iterations >= 5_000_000) break;
    iterations = Math.ceil((iterations * TARGET_MS) / Math.max(elapsed, 1));
  }

  const samples = [];
  for (let s = 0; s < SAMPLES; s++) {
    const start = performance.now();
    for (let i = 0; i < iterations; i++) fn(i);
    samples.push(performance.now() - start);
  }

  const ms = median(samples);
  return {
    name,
    iterations,
    msPerRun: Number(ms.toFixed(3)),
    nsPerOp: Number(((ms * 1_000_000) / iterations).toFixed(1)),
    opsPerSec: Math.round((iterations / ms) * 1000),
  };
}

const simple = createLogger('bench', { silent: true, env: 'production' });
const redact = createLogger('bench', {
  silent: true,
  env: 'production',
  redact: true,
});
const childSource = createLogger('bench', { silent: true, env: 'production' });
const context = createLogger('bench', { silent: true, env: 'production' });

const results = [
  bench('prod_simple', (i) =>
    simple.info('Request handled', {
      method: 'GET',
      path: '/users/42',
      status: 200,
      n: i,
    }),
  ),
  bench('prod_data_redact', (i) =>
    redact.info('Login attempt', {
      email: 'user@example.com',
      password: 'hunter2',
      token: 'abc123',
      userId: i,
    }),
  ),
  bench('child_logger', (i) =>
    childSource.child('db').info('Query complete', { table: 'users', ms: i }),
  ),
  bench('run_with_context', (i) =>
    runWithContext({ correlationId: `req-${i}` }, () =>
      context.info('Contextual log', { step: i }),
    ),
  ),
];

const runtime =
  typeof Bun !== 'undefined' ? `Bun ${Bun.version}` : `Node ${process.version}`;

console.log(JSON.stringify({ runtime, results }, null, 2));
