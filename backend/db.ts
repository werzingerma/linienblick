import { readFileSync } from 'node:fs';
import pg from 'pg';


export const pool = new pg.Pool({
  host: process.env.PGHOST || 'db',
  user: process.env.PGUSER || 'linienblick_api',
  database: 'linienblick',
  password: process.env.PGPASSWORD || readFileSync('/run/db-key/password', 'utf8').trim(),
  connectionTimeoutMillis: 5000,
  statement_timeout: 10000,
});
pool.on('error', () => console.error('Verbindung zur Datenbank unterbrochen'));
export async function keys() {
  const { rows } = await pool.query(
    'SELECT public_key AS "publicKey", private_key AS "privateKey" FROM vapid_keys',
  );
  return rows[0] as { publicKey: string; privateKey: string };
}
