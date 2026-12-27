-- the book's own map: one picture per book, and marks on it that point to entries
ALTER TABLE project ADD COLUMN map_image_path VARCHAR(500);

-- x and y are fractions of the picture's width and height (0..1), so marks stay put at any size
CREATE TABLE map_marker (
    id          UUID PRIMARY KEY,
    project_id  UUID       NOT NULL,
    entity_id   UUID       NOT NULL,
    x           DOUBLE     NOT NULL,
    y           DOUBLE     NOT NULL,
    created_at  TIMESTAMP  NOT NULL,
    CONSTRAINT fk_marker_project FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_marker_entity FOREIGN KEY (entity_id) REFERENCES world_entity (id) ON DELETE CASCADE
);

CREATE INDEX idx_marker_project ON map_marker (project_id);
