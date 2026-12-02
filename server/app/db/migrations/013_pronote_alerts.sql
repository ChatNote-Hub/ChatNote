ALTER TABLE grades_seen RENAME TO pronote_seen;
ALTER TABLE pronote_seen RENAME COLUMN grade_id TO item_id;
ALTER TABLE pronote_seen ADD COLUMN kind TEXT NOT NULL DEFAULT 'notes';
ALTER TABLE pronote_seen DROP CONSTRAINT grades_seen_pkey;
ALTER TABLE pronote_seen ADD PRIMARY KEY (user_id, student_key, kind, item_id);

ALTER TABLE users ADD COLUMN notif_prefs JSONB NOT NULL DEFAULT '{}'::jsonb;
