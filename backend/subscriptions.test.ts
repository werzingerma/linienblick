import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';

test('Rate-Limit der Geräteroute gilt pro IP und endet nach einer Minute', async (t) => {
  // Avoid reading Docker credentials. Only the public key query runs during registration.
  t.mock.property(process, 'env', { ...process.env, PGPASSWORD: 'unused' });
  const { pool } = await import('./db.ts');
  t.mock.method(pool, 'query', async () => ({ rows: [{ public_key: 'test' }] }));
  const { attachSubscriptions } = await import('./subscriptions.ts');
  const app = Fastify();
  t.after(() => app.close());
  await app.register(rateLimit, { max: 420, timeWindow: '1 minute' });
  await attachSubscriptions(app);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const attempt = (remoteAddress = '192.0.2.1') =>
    app.inject({ method: 'PUT', url: '/api/push/device', remoteAddress });

  // No bearer token, so requests reaching the handler return 401 without writing data.
  for (let i = 0; i < 20; i++) assert.equal((await attempt()).statusCode, 401);
  const blocked = await attempt();
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.headers['retry-after'], '60');
  assert.equal((await attempt('192.0.2.2')).statusCode, 401);
  now += 59_999;
  assert.equal((await attempt()).statusCode, 429);
  now += 1;
  assert.equal((await attempt()).statusCode, 401);
});
