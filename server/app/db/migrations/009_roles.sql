ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('eleve', 'parent', 'professeur', 'personnel', 'admin'));
UPDATE users SET role = 'professeur' WHERE role = 'personnel' AND fonction ILIKE 'professeur%';

CREATE TABLE parent_children (
    parent_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pronote_ref TEXT,
    PRIMARY KEY (parent_id, child_id)
);
CREATE INDEX idx_parent_children_child ON parent_children (child_id);

ALTER TABLE messages DROP CONSTRAINT messages_type_check;
ALTER TABLE messages ADD CONSTRAINT messages_type_check
    CHECK (type IN ('texte', 'cours', 'emploi_du_temps', 'sondage', 'image', 'fichier', 'vocal', 'devoir', 'annonce'));

CREATE TABLE announcements (
    id               BIGSERIAL PRIMARY KEY,
    establishment_id TEXT NOT NULL REFERENCES establishments(id) ON DELETE CASCADE,
    author_id        TEXT REFERENCES users(id) ON DELETE SET NULL,
    titre            TEXT NOT NULL,
    contenu          TEXT NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_announcements_establishment ON announcements (establishment_id, created_at DESC);

CREATE TABLE announcement_messages (
    announcement_id BIGINT NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    message_id      BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    PRIMARY KEY (announcement_id, conversation_id)
);
