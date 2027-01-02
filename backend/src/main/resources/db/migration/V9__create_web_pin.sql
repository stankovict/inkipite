-- where characters were dragged to in the web of characters, one place per character and book;
-- kept in the book, so a backup and an exported book carry the layout along
CREATE TABLE web_pin (
    entity_id   UUID PRIMARY KEY,
    project_id  UUID    NOT NULL,
    x           DOUBLE  NOT NULL,
    y           DOUBLE  NOT NULL,
    CONSTRAINT fk_pin_project FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_pin_entity FOREIGN KEY (entity_id) REFERENCES world_entity (id) ON DELETE CASCADE
);

CREATE INDEX idx_pin_project ON web_pin (project_id);
