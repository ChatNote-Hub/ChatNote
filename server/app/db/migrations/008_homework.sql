ALTER TABLE messages DROP CONSTRAINT messages_type_check;
ALTER TABLE messages ADD CONSTRAINT messages_type_check
    CHECK (type IN ('texte', 'cours', 'emploi_du_temps', 'sondage', 'image', 'fichier', 'vocal', 'devoir'));

CREATE TABLE homework_marks (
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    homework_id TEXT NOT NULL,
    done        BOOLEAN NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, homework_id)
);
