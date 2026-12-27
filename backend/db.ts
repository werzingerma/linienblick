import { readFileSync } from 'node:fs';
import pg from 'pg';
import webpush from 'web-push';

export const pool = new pg.Pool({
  host: process.env.PGHOST || 'db',
  user: 'linienblick',
  database: 'linienblick',
  password: process.env.PGPASSWORD || readFileSync('/run/db-key/password', 'utf8').trim(),
  connectionTimeoutMillis: 5000,
  statement_timeout: 10000,
});
pool.on('error', () => console.error('Verbindung zur Datenbank unterbrochen'));
export async function initialize() {
  await pool.query(readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8'));
  const pair = webpush.generateVAPIDKeys();
  await pool.query('INSERT INTO vapid_keys(public_key,private_key) VALUES($1,$2) ON CONFLICT DO NOTHING', [
    pair.publicKey,
    pair.privateKey,
  ]);
}
export async function keys() {
  const { rows } = await pool.query(
    'SELECT public_key AS "publicKey", private_key AS "privateKey" FROM vapid_keys',
  );
  return rows[0] as { publicKey: string; privateKey: string };
}
