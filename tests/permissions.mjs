import assert from 'node:assert/strict';
import { pool } from './backend/db.ts';
const { rows: [grants] } = await pool.query(`
  SELECT current_user, rolsuper,
    has_schema_privilege('public','CREATE') AS ddl,
    has_column_privilege('vapid_keys','private_key','SELECT') AS private,
    has_table_privilege('devices','INSERT') AS register,
    has_table_privilege('alert_state','INSERT') AS notify
  FROM pg_roles WHERE rolname=current_user`);
const api = process.env.PGUSER === 'linienblick_api';
assert.deepEqual(grants, {
  current_user: api ? 'linienblick_api' : 'linienblick_worker',
  rolsuper: false, ddl: false, private: !api, register: api, notify: !api,
});
await pool.end();
