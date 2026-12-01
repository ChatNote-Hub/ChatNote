CREATE TABLE establishments (
    id          TEXT PRIMARY KEY,
    nom         TEXT NOT NULL,
    ville       TEXT,
    pronote_url TEXT UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO establishments (id, nom) VALUES ('demo', 'Établissement de démonstration');

ALTER TABLE users ADD COLUMN establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE;
UPDATE users SET establishment_id = 'demo';
ALTER TABLE users ALTER COLUMN establishment_id SET NOT NULL;
ALTER TABLE users DROP CONSTRAINT users_login_key;
ALTER TABLE users ADD CONSTRAINT users_establishment_login_key UNIQUE (establishment_id, login);

ALTER TABLE conversations ADD COLUMN establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE;
UPDATE conversations SET establishment_id = 'demo';
ALTER TABLE conversations ALTER COLUMN establishment_id SET NOT NULL;

ALTER TABLE sessions DROP CONSTRAINT sessions_provider_check;
ALTER TABLE sessions ADD CONSTRAINT sessions_provider_check CHECK (provider IN ('demo', 'pronote', 'ent', 'qrcode'));

CREATE INDEX idx_users_establishment ON users (establishment_id);
CREATE INDEX idx_conversations_establishment ON conversations (establishment_id);
