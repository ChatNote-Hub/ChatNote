CREATE TABLE blocks (
    blocker_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (blocker_id, blocked_id)
);
CREATE INDEX idx_blocks_blocked ON blocks (blocked_id);

CREATE TABLE reports (
    id               BIGSERIAL PRIMARY KEY,
    establishment_id TEXT NOT NULL REFERENCES establishments(id) ON DELETE CASCADE,
    reporter_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
    target_user_id   TEXT REFERENCES users(id) ON DELETE SET NULL,
    message_id       BIGINT REFERENCES messages(id) ON DELETE SET NULL,
    conversation_id  TEXT REFERENCES conversations(id) ON DELETE SET NULL,
    message_excerpt  TEXT,
    reason           TEXT NOT NULL CHECK (reason IN ('harcelement', 'insultes', 'contenu_inapproprie', 'spam', 'autre')),
    details          TEXT NOT NULL DEFAULT '',
    status           TEXT NOT NULL DEFAULT 'ouvert' CHECK (status IN ('ouvert', 'traite', 'rejete')),
    handled_by       TEXT REFERENCES users(id) ON DELETE SET NULL,
    handled_at       TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_reports_establishment ON reports (establishment_id, status, created_at DESC);
