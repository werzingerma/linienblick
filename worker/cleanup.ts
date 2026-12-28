import type { PoolClient } from 'pg';

// The browser renews last_seen_at. Worker polling alone must never extend retention.
export async function cleanup(db: PoolClient) {
  await db.query("DELETE FROM devices WHERE last_seen_at < now() - interval '90 days'");
  // A device can have both a daily and a one-off alarm. Expire each separately.
  await db.query(`
    WITH expired AS (
      SELECT owner_hash,revision,array_agg(item.key) AS directions
      FROM devices, LATERAL jsonb_each(profiles) item
      WHERE item.value->>'goal'='' AND (item.value->>'until')::bigint <= extract(epoch from now())*1000
      GROUP BY owner_hash,revision
    ), trimmed AS (
      UPDATE devices d SET profiles = d.profiles - e.directions, revision=d.revision+1
      FROM expired e WHERE d.owner_hash=e.owner_hash AND d.revision=e.revision
      RETURNING d.owner_hash,e.directions
    )
    DELETE FROM alert_state a USING trimmed t
      WHERE a.owner_hash=t.owner_hash AND a.direction=ANY(t.directions)`);
  await db.query("DELETE FROM devices WHERE profiles='{}'::jsonb");
}
