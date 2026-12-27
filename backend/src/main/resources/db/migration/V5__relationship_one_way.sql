-- a one-way link is shown only on the entry where it was written
ALTER TABLE relationship ADD COLUMN one_way BOOLEAN DEFAULT FALSE NOT NULL;
