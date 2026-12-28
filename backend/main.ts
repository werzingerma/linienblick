import { monitor } from './monitor.ts';
import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { deviceLimit, FeedBudget } from './limits.ts';
import { attachFeed } from './vag.ts';

import { pool } from './db.ts';
import { attachSubscriptions } from './subscriptions.ts';

const app = Fastify({ bodyLimit: 8192, trustProxy: (_address: string, hop: number) => hop === 0 });
await app.register(rateLimit, { max: 420, timeWindow: '1 minute' });
const budget = new FeedBudget();
attachFeed(app, budget);
monitor('API', async () => {
  const { rows } = await pool.query('SELECT count(*)::int AS devices FROM devices');
  return { devices: rows[0].devices / deviceLimit, limited: budget.overloaded() };
});
// Caddy exposes /api/* only. No device identifiers or routes in monitoring.
app.get('/internal/capacity', async (_req, reply) => {
  const { rows } = await pool.query('SELECT count(*)::int AS devices FROM devices');
  const devices = rows[0].devices;
  const limited = budget.overloaded();
  const ok = devices < deviceLimit * 0.8 && !limited;
  return reply.code(ok ? 200 : 503).send({ ok, devices, deviceLimit, limited });
});
app.setErrorHandler((_error, _request, reply) =>
  reply.code((_error as { statusCode?: number }).statusCode || 500).send({ error: 'Anfrage fehlgeschlagen' }),
);
await attachSubscriptions(app);
app.get('/api/health', async () => {
  await pool.query('SELECT 1');
  return { ok: true };
});
app.addHook('onClose', async () => {
  await pool.end();
});
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => app.close());
await app.listen({ host: process.env.LISTEN_HOST || '127.0.0.1', port: 3000 });
console.log('Linienblick API bereit');
