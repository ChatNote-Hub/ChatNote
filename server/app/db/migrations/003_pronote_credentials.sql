CREATE TABLE pronote_credentials (
    user_id         TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    pronote_url     TEXT NOT NULL,
    username        TEXT NOT NULL,
    device_uuid     TEXT NOT NULL,
    token_encrypted TEXT NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
