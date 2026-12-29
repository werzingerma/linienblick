import { pool } from '../backend/db.ts';
import { restore } from '../backend/network.ts';
import { fetchCommute } from '../shared/commute.js';
import { sendNotification, type PushSubscription } from 'web-push';
import { activeWindow, decide } from './check.ts';
import type { State } from './check.ts';
export type Device = {
  owner_hash: string;
  revision: string;
  profiles: Record<string, { goal: string; until: number }>;
  subscription: PushSubscription;
};

export async function check(
  device: Device,
  dir: string,
  signal: AbortSignal,
  send = sendNotification,
) {
  const { owner_hash: id, revision, profiles } = device;
  const config = restore(profiles[dir]);
  if (!config?.alarm || !activeWindow(config.goal, profiles[dir].until, Date.now())) return;
  const data = await fetchCommute(config, signal, Date.now());
  if (!activeWindow(config.goal, profiles[dir].until, Date.now())) return;
  const { rows } = await pool.query<State>(
    `SELECT previous,sent FROM devices d LEFT JOIN alert_state s
   ON d.owner_hash=s.owner_hash AND s.direction=$2 WHERE d.owner_hash=$1 AND d.revision=$3`,
    [id, dir, revision],
  );
  if (!rows.length) return;
  const { previous, notice } = decide(config, data, Date.now(), rows[0]);
  if (notice) {
    try {
      await send(device.subscription, JSON.stringify({ direction: dir, text: notice.text }), {
        TTL: 120,
        urgency: 'high',
        timeout: 8500,
      });
    } catch (error) {
      if ([404, 410].includes((error as { statusCode: number }).statusCode)) {
        await pool.query('DELETE FROM devices WHERE owner_hash=$1 AND revision=$2', [id, revision]);
        return;
      }
      throw error;
    }
  }
  await pool.query(
    `INSERT INTO alert_state(owner_hash,direction,previous,sent)
 SELECT owner_hash,$2,$3,$4 FROM devices WHERE owner_hash=$1 AND revision=$5
 ON CONFLICT(owner_hash,direction) DO UPDATE SET previous=excluded.previous,sent=excluded.sent`,
    [id, dir, previous ?? null, notice?.id ?? rows[0].sent ?? null, revision],
  );
}
