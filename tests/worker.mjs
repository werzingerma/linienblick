// Run from the worker image via stdin. Only synthetic stops and a fake push receiver are used.
import { randomUUID, randomBytes, createECDH } from 'node:crypto';
import assert from 'node:assert/strict';
import { setVapidDetails, generateRequestDetails } from 'web-push';
import { cleanup } from './worker/cleanup.ts';
import { check } from './worker/device.ts';
import { pool, keys } from './backend/db.ts';

const id = randomUUID();
const profile = {
  there: {
    from: 2164,
    to: 510,
    path: 'U1/RF/HB',
    walk: 5,
    fast: 3,
    transfer: 4,
    last: 0,
    goal: '',
    alarm: 3,
    until: Date.now() + 5400000,
  },
};
const subscription = {
  endpoint: 'https://test.invalid/' + id,
  keys: {
    auth: randomBytes(16).toString('base64url'),
    p256dh: createECDH('prime256v1').generateKeys().toString('base64url'),
  },
};
const now = Date.now(),
  iso = (min) => new Date(now + min * 60000).toISOString();
const Metadata = { Timestamp: iso(0) };
const ride = {
  Linienname: 'U1',
  Fahrtnummer: 123,
  Betriebstag: '2026-12-27',
  Richtung: 'Richtung1',
  Produkt: 'UBahn',
  AbfahrtszeitSoll: iso(10),
  AbfahrtszeitIst: iso(10),
  Prognose: true,
};
let cancelled = false;
globalThis.fetch = async (target) => {
  const path = new URL(target).pathname;
  if (path.includes('/Abfahrten/')) return Response.json({ Metadata, VGNKennung: 2164, Abfahrten: [ride] });
  if (path.endsWith('/123'))
    return Response.json({
      Metadata,
      Prognose: true,
      Fahrtverlauf: [
        { VAGKennung: 'RF' },
        { VAGKennung: 'HB', AnkunftszeitSoll: iso(29), AnkunftszeitIst: iso(34) },
      ],
    });
  return Response.json({ Metadata, Fahrten: [{ ...ride, FaelltAus: cancelled }] });
};
try {
  const { publicKey, privateKey } = await keys();
  setVapidDetails('mailto:test@example.org', publicKey, privateKey);
  const {
    rows: [device],
  } = await pool.query(
    'INSERT INTO devices(owner_hash,profiles,subscription) VALUES ($1,$2,$3) RETURNING *',
    [id, profile, subscription],
  );
  await pool.query('SET ROLE linienblick_worker');
  const messages = [];
  const run = () =>
    check(device, 'there', new AbortController().signal, async (sub, payload, opts) => {
      const req = generateRequestDetails(sub, payload, opts);
      assert.ok(req.body.length > 0);
      assert.equal(req.headers.TTL, 120);
      messages.push(JSON.parse(payload));
    });
  await run();
  await run();
  assert.equal(messages.length, 1);
  assert.match(messages[0].text, /5 Min/);
  cancelled = true;
  await run();
  assert.equal(messages.length, 2);
  assert.match(messages[1].text, /fällt aus/);
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('RESET ROLE');
    await db.query('UPDATE devices SET profiles=$2 WHERE owner_hash=$1', [
      id, { there: { goal: '', until: 1 }, back: { goal: '08:00' } },
    ]);
    await db.query('SET LOCAL ROLE linienblick_worker');
    await cleanup(db);
    const remaining = await db.query('SELECT profiles FROM devices WHERE owner_hash=$1', [id]);
    assert.deepEqual(remaining.rows[0].profiles, { back: { goal: '08:00' } });
    assert.equal((await db.query('SELECT 1 FROM alert_state WHERE owner_hash=$1', [id])).rowCount, 0);
    await db.query('RESET ROLE');
    await db.query("UPDATE devices SET last_seen_at=now()-interval '91 days' WHERE owner_hash=$1", [id]);
    await db.query('SET LOCAL ROLE linienblick_worker');
    await cleanup(db);
    assert.equal((await db.query('SELECT 1 FROM devices WHERE owner_hash=$1', [id])).rowCount, 0);
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
  console.log('Worker: PostgreSQL, VAG-Zeitvergleich, Push-Verschlüsselung, Deduplizierung und Ausfall OK');
} finally {
  await pool.query('DELETE FROM devices WHERE owner_hash=$1', [id]);
  await pool.end();
}
