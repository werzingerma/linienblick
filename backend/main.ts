import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { attachFeed } from './vag.ts';

import { pool, initialize } from './db.ts';
import { attachSubscriptions } from './subscriptions.ts';

await initialize();
const app = Fastify({ bodyLimit: 8192, trustProxy: (_address: string, hop: number) => hop === 0 });
await app.register(rateLimit, { max: 420, timeWindow: '1 minute' });
attachFeed(app);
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
