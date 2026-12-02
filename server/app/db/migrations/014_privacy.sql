CREATE TABLE conversation_keys (
    conversation_id TEXT PRIMARY KEY REFERENCES conversations(id) ON DELETE CASCADE,
    kek_id          TEXT NOT NULL,
    wrapped         BYTEA NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE establishment_keys (
    establishment_id TEXT PRIMARY KEY REFERENCES establishments(id) ON DELETE CASCADE,
    kek_id           TEXT NOT NULL,
    wrapped          BYTEA NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE messages ADD COLUMN sealed BYTEA;
ALTER TABLE attachments ADD COLUMN sealed BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE reports ADD COLUMN excerpt_sealed BYTEA;

CREATE TABLE content_access_log (
    id              BIGSERIAL PRIMARY KEY,
    establishment_id TEXT NOT NULL,
    actor_id        TEXT NOT NULL,
    actor_nom       TEXT NOT NULL,
    action          TEXT NOT NULL CHECK (action IN ('contexte', 'piece_jointe', 'suppression')),
    report_id       BIGINT,
    conversation_id TEXT,
    message_ids     BIGINT[] NOT NULL DEFAULT '{}',
    subject_ids     TEXT[] NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_access_log_establishment ON content_access_log (establishment_id, id DESC);
CREATE INDEX idx_access_log_subjects ON content_access_log USING GIN (subject_ids);

CREATE FUNCTION content_access_log_append_only() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' AND OLD.created_at < now() - interval '3 years' THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'content_access_log is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER content_access_log_guard
    BEFORE UPDATE OR DELETE ON content_access_log
    FOR EACH ROW EXECUTE FUNCTION content_access_log_append_only();
