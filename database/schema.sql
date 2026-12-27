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
CREATE UNIQUE INDEX IF NOT EXISTS unique_endpoint ON devices ((subscription->>'endpoint'));

CREATE TABLE IF NOT EXISTS alert_state (
    owner_hash text NOT NULL REFERENCES devices ON DELETE CASCADE,
    direction text NOT NULL CHECK (direction IN ('there','back')),
    previous jsonb,
    sent text,
    PRIMARY KEY (owner_hash, direction)
);
