import { check, type Device } from './device.ts';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pool, keys } from '../backend/db.ts';
import { setFeedBase } from '../shared/train.js';
import webpush from 'web-push';

const vapid = await keys();
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'https://github.com/werzingerma',
  vapid.publicKey,
  vapid.privateKey,
);
setFeedBase(process.env.VAG_BASE || 'http://api:3000/api/vag/');
const stop = new AbortController();
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => stop.abort());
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
    const tasks = rows.flatMap((d) => Object.keys(d.profiles).map((dir) => () => check(d, dir, stop.signal)));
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
