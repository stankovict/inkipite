CREATE TABLE relationship (
    id             UUID PRIMARY KEY,
    project_id     UUID          NOT NULL,
    source_id      UUID          NOT NULL,
    target_id      UUID          NOT NULL,
    kind           VARCHAR(40)   NOT NULL,
    label          VARCHAR(100)  NOT NULL,
    inverse_label  VARCHAR(100)  NOT NULL,
    note           VARCHAR(500),
    created_at     TIMESTAMP     NOT NULL,
    CONSTRAINT fk_relationship_project FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_relationship_source FOREIGN KEY (source_id) REFERENCES world_entity (id) ON DELETE CASCADE,
    CONSTRAINT fk_relationship_target FOREIGN KEY (target_id) REFERENCES world_entity (id) ON DELETE CASCADE
);

CREATE INDEX idx_relationship_source ON relationship (source_id);
CREATE INDEX idx_relationship_target ON relationship (target_id);
CREATE INDEX idx_relationship_project ON relationship (project_id);
