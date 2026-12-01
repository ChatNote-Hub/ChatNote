ALTER TABLE messages ADD COLUMN type TEXT NOT NULL DEFAULT 'texte'
    CHECK (type IN ('texte', 'cours', 'emploi_du_temps', 'sondage'));
ALTER TABLE messages ADD COLUMN payload JSONB;

CREATE TABLE polls (
    message_id  BIGINT PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,
    question    TEXT NOT NULL,
    anonymous   BOOLEAN NOT NULL DEFAULT FALSE,
    multiple    BOOLEAN NOT NULL DEFAULT FALSE,
    closes_at   TIMESTAMPTZ,
    closed_at   TIMESTAMPTZ
);

CREATE TABLE poll_options (
    id          BIGSERIAL PRIMARY KEY,
    message_id  BIGINT NOT NULL REFERENCES polls(message_id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    label       TEXT NOT NULL,
    UNIQUE (message_id, position)
);

CREATE TABLE poll_votes (
    option_id   BIGINT NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
    message_id  BIGINT NOT NULL REFERENCES polls(message_id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    voted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (option_id, user_id)
);

CREATE INDEX idx_poll_votes_message ON poll_votes (message_id);
