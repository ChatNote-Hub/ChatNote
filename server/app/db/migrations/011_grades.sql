CREATE TABLE grades_seen (
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_key TEXT NOT NULL,
    grade_id    TEXT NOT NULL,
    seen_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, student_key, grade_id)
);
