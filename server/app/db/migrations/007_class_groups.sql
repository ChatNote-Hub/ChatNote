ALTER TABLE conversations ADD COLUMN class_name TEXT;

CREATE UNIQUE INDEX uq_conversations_class
    ON conversations (establishment_id, class_name)
    WHERE class_name IS NOT NULL;

UPDATE conversations SET class_name = 'Terminale G3'
    WHERE id = 'terminale-g3' AND establishment_id = 'demo';
