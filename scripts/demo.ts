import { createLogger, runWithContext } from '../dist/index.js';

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const api = createLogger('api');
const db = api.child('db');

api.info('Server started', { port: 3000, env: 'development' });
await sleep(420);

db.debug('Connection pool ready', { size: 10, idle: 8 });
await sleep(380);

await runWithContext({ correlationId: 'req_8f2a' }, async () => {
  api.info('GET /users/42', { status: 200, duration: '12ms' });
  await sleep(300);
  db.warn('Slow query', { table: 'users', duration: '240ms' });
});
await sleep(420);

api.error('Payment failed', { code: 'card_declined', attempt: 2 });
await sleep(900);

const auth = createLogger('auth', { redact: true });
auth.info('Login', {
  email: 'user@example.com',
  password: 'hunter2',
  token: 'sk_live_51H8x',
});
await sleep(900);

const prod = createLogger('api', { env: 'production' });
prod.info('Server started', { port: 3000 });
prod.info('Login', { email: 'user@example.com', password: 'hunter2' });
prod.warn('Slow query', { table: 'users', duration: '240ms' });
prod.error('Payment failed', { code: 'card_declined', attempt: 2 });
await sleep(600);
