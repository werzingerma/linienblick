CREATE TABLE IF NOT EXISTS vapid_keys (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    public_key text NOT NULL,
    private_key text NOT NULL
);
CREATE TABLE IF NOT EXISTS devices (
    owner_hash text PRIMARY KEY,
    subscription jsonb NOT NULL,
    profiles jsonb NOT NULL,
    revision bigint NOT NULL DEFAULT 1,
    updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE devices ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX IF NOT EXISTS unique_endpoint ON devices ((subscription->>'endpoint'));

CREATE TABLE IF NOT EXISTS alert_state (
    owner_hash text NOT NULL REFERENCES devices ON DELETE CASCADE,
    direction text NOT NULL CHECK (direction IN ('there','back')),
    previous jsonb,
    sent text,
    PRIMARY KEY (owner_hash, direction)
);

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON devices, alert_state, vapid_keys FROM PUBLIC, linienblick_api, linienblick_worker;
GRANT USAGE ON SCHEMA public TO linienblick_api, linienblick_worker;
GRANT SELECT(public_key) ON vapid_keys TO linienblick_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON devices TO linienblick_api;
GRANT SELECT(owner_hash), DELETE ON alert_state TO linienblick_api;
GRANT SELECT ON vapid_keys TO linienblick_worker;
GRANT SELECT, DELETE ON devices TO linienblick_worker;
GRANT UPDATE(profiles,revision) ON devices TO linienblick_worker;
GRANT DELETE ON alert_state TO linienblick_worker;
GRANT SELECT, INSERT, UPDATE ON alert_state TO linienblick_worker;
