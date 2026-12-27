-- short notes written in the margin; entity_id is empty for notes about the whole book
CREATE TABLE margin_note (
    id          UUID PRIMARY KEY,
    project_id  UUID           NOT NULL,
    entity_id   UUID,
    text        VARCHAR(1000)  NOT NULL,
    created_at  TIMESTAMP      NOT NULL,
    CONSTRAINT fk_note_project FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_note_entity FOREIGN KEY (entity_id) REFERENCES world_entity (id) ON DELETE CASCADE
);

CREATE INDEX idx_note_entity ON margin_note (entity_id);
CREATE INDEX idx_note_project ON margin_note (project_id);
