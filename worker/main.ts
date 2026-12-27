import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pool, keys } from '../backend/db.ts';
import { restore } from '../backend/network.ts';
import { fetchCommute } from '../shared/commute.js';
import { setFeedBase } from '../shared/train.js';
import webpush from 'web-push';
import { activeWindow, decide } from './check.ts';
import type { State } from './check.ts';

const vapid = await keys();
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'https://github.com/werzingerma',
  vapid.publicKey,
  vapid.privateKey,
);
setFeedBase(process.env.VAG_BASE || 'http://api:3000/api/vag/');
const stop = new AbortController();
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => stop.abort());
type Device = {
  owner_hash: string;
  revision: string;
  profiles: Record<string, { goal: string; until: number }>;
  subscription: webpush.PushSubscription;
};

async function check(device: Device, dir: string) {
  const { owner_hash: id, revision, profiles } = device;
  const config = restore(profiles[dir]);
  if (!config?.alarm || !activeWindow(config.goal, profiles[dir].until, Date.now())) return;
  const data = await fetchCommute(config, stop.signal, Date.now());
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
      await webpush.sendNotification(
        device.subscription,
        JSON.stringify({ direction: dir, text: notice.text }),
        { TTL: 120, urgency: 'high', timeout: 8500 },
      );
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
async function cycle() {
  const lock = await pool.connect();
  try {
    if (!(await lock.query('SELECT pg_try_advisory_lock(582131) AS acquired')).rows[0].acquired) return;
    await lock.query(`DELETE FROM devices WHERE NOT EXISTS (
   SELECT FROM jsonb_each(profiles) AS item WHERE item.value->>'goal'<>'' OR
    (item.value->>'until')::bigint > extract(epoch from now())*1000)`);
    const { rows } = await lock.query<Device>(
      'SELECT owner_hash,revision,subscription,profiles FROM devices',
    );
    const tasks = rows.flatMap((d) => Object.keys(d.profiles).map((dir) => () => check(d, dir)));
    let failures = 0;
    async function run() {
      while (tasks.length && !stop.signal.aborted) {
        try {
          await tasks.shift()!();
        } catch {
          failures++;
        }
      }
    }
    await Promise.all([run(), run(), run()]);
    if (failures)
      console.warn(failures, 'Alarmprüfungen fehlgeschlagen, erneuter Versuch im nächsten Durchlauf');
    writeFileSync('/tmp/worker-ready', String(Date.now()));
  } finally {
    lock.release(true);
  }
}
while (!stop.signal.aborted) {
  const started = Date.now();
  try {
    await cycle();
  } catch {
    console.error('Alarmprüfung nicht verfügbar');
  }
  await sleep(Math.max(1000, 45000 - (Date.now() - started)), undefined, { signal: stop.signal }).catch(
    () => {},
  );
}
await pool.end();
