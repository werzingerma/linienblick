import { readFileSync } from 'node:fs';
import { generateVAPIDKeys } from 'web-push';
import { pool } from './db.ts';

// Only the one-shot migration has access to the three credential volumes.
const db = await pool.connect();
try {
  await db.query('BEGIN');
  await db.query('SELECT pg_advisory_xact_lock(582132)');
  for (const service of ['api', 'worker']) {
    const role = 'linienblick_' + service;
    const secret = readFileSync('/run/' + service + '-key/password', 'utf8').trim();
    if (!/^[0-9a-f]{64}$/.test(secret)) throw Error('Invalid database credential');
    const found = await db.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [role]);
    // Role identifiers are fixed above. Utility commands do not accept bind parameters.
    await db.query(`${found.rowCount ? 'ALTER' : 'CREATE'} ROLE ${role}
      LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${secret}'`);
  }
  await db.query(readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8'));
  const pair = generateVAPIDKeys();
  await db.query('INSERT INTO vapid_keys(public_key,private_key) VALUES($1,$2) ON CONFLICT DO NOTHING', [
    pair.publicKey, pair.privateKey,
  ]);
  await db.query('COMMIT');
} catch {
  await db.query('ROLLBACK');
  console.error('Datenbankeinrichtung fehlgeschlagen');
  process.exitCode = 1;
} finally {
  db.release();
  await pool.end();
}
