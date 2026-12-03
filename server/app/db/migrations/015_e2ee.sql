CREATE TABLE user_keys (
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    version     INTEGER NOT NULL,
    public_key  TEXT NOT NULL,
    backup      JSONB NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, version)
);

ALTER TABLE attachments DROP CONSTRAINT attachments_kind_check;
ALTER TABLE attachments ADD CONSTRAINT attachments_kind_check CHECK (kind IN ('image', 'fichier', 'vocal', 'chiffre'));

ALTER TABLE messages DROP CONSTRAINT messages_type_check;
ALTER TABLE messages ADD CONSTRAINT messages_type_check
    CHECK (type IN ('texte', 'cours', 'emploi_du_temps', 'sondage', 'image', 'fichier', 'vocal', 'devoir', 'annonce', 'chiffre'));
