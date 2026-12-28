import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { deviceLimit } from './limits.ts';
import { profiles } from './network.ts';
import { pool } from './db.ts';
import type { PushSubscription } from 'web-push';

export function subscription(value: unknown) {
  const s = value as PushSubscription;
  if (typeof s?.endpoint !== 'string' || s.endpoint.length > 2048 || !s.keys) return;
  let url;
  try {
    url = new URL(s.endpoint);
  } catch {
    return;
  }
  const host = url.hostname;
  const allowed = [
    'fcm.googleapis.com',
    'updates.push.services.mozilla.com',
    'push.services.mozilla.com',
    'web.push.apple.com',
  ];
  if (
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    url.hash ||
    url.pathname === '/' ||
    !(allowed.includes(host) || host.endsWith('.notify.windows.com') || host.endsWith('.push.apple.com'))
  )
    return;
  const { auth, p256dh } = s.keys;
  if (
    typeof auth !== 'string' ||
    typeof p256dh !== 'string' ||
    !/^[\w-]{22}$/.test(auth) ||
    !/^[\w-]{87}$/.test(p256dh)
  )
    return;
  return { endpoint: url.href, keys: { auth, p256dh } };
}
export async function attachSubscriptions(app: FastifyInstance) {
  const {
    rows: [{ public_key: publicKey }],
  } = await pool.query('SELECT public_key FROM vapid_keys');
  app.get('/api/push/key', async () => ({ publicKey }));
  app.route<{ Body: { subscription?: unknown; profiles?: unknown } }>({
    method: ['PUT', 'DELETE'],
    url: '/api/push/device',
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    async handler(req, reply) {
      const token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if (!token) return reply.code(401).send({ error: 'Geräteschlüssel fehlt' });
      const id = createHash('sha256').update(token).digest('hex');
      if (req.method === 'DELETE') {
        await pool.query('DELETE FROM devices WHERE owner_hash=$1', [id]);
        return reply.code(204).send();
      }
      const sub = subscription(req.body?.subscription),
        routes = profiles(req.body?.profiles);
      if (!sub || !routes) return reply.code(400).send({ error: 'Abo oder Strecke ungültig' });
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Serialize admission, including across simultaneous requests at the cap.
        await client.query('SELECT pg_advisory_xact_lock(582133)');
        const { rows } = await client.query(
          'SELECT count(*) >= $1 AND NOT EXISTS (SELECT 1 FROM devices WHERE owner_hash=$2) AS full FROM devices',
          [deviceLimit, id],
        );
        if (rows[0].full) {
          await client.query('ROLLBACK');
          return reply.code(503).send({ error: 'Gerätelimit erreicht' });
        }
        const changed = await client.query(
          `INSERT INTO devices(owner_hash,subscription,profiles) VALUES($1,$2,$3)
     ON CONFLICT(owner_hash) DO UPDATE SET subscription=excluded.subscription,profiles=excluded.profiles,
     updated_at=now(),revision=devices.revision+1
     WHERE devices.profiles IS DISTINCT FROM excluded.profiles OR devices.subscription IS DISTINCT FROM excluded.subscription`,
          [id, sub, routes],
        );
        await client.query('UPDATE devices SET last_seen_at=now() WHERE owner_hash=$1', [id]);
        if (changed.rowCount) await client.query('DELETE FROM alert_state WHERE owner_hash=$1', [id]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        if ((error as { code?: string }).code === '23505')
          return reply.code(409).send({ error: 'Gerät bereits registriert' });
        throw error;
      } finally {
        client.release();
      }
      return reply.code(204).send();
    },
  });
}
