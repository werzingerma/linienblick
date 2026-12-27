import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { attachFeed } from './vag.ts';

const app = Fastify({ bodyLimit: 8192, trustProxy: (_address:string, hop:number) => hop===0 });
await app.register(rateLimit, { max: 420, timeWindow: '1 minute' });
attachFeed(app);
app.get('/api/health', async () => ({ ok: true }));
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => app.close());
await app.listen({ host: process.env.LISTEN_HOST || '127.0.0.1', port: 3000 });
console.log('Linienblick API bereit');
