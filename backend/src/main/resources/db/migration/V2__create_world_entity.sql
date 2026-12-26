CREATE TABLE world_entity (
    id          UUID PRIMARY KEY,
    project_id  UUID          NOT NULL,
    type        VARCHAR(30)   NOT NULL,
    name        VARCHAR(200)  NOT NULL,
    epithet     VARCHAR(300),
    content     VARCHAR(100000),
    image_path  VARCHAR(500),
    created_at  TIMESTAMP     NOT NULL,
    updated_at  TIMESTAMP     NOT NULL,
    CONSTRAINT fk_world_entity_project
        FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE
);

CREATE INDEX idx_world_entity_project_type ON world_entity (project_id, type);

CREATE TABLE world_entity_attribute (
    entity_id   UUID          NOT NULL,
    position    INTEGER       NOT NULL,
    attr_label  VARCHAR(100)  NOT NULL,
    attr_value  VARCHAR(1000),
    PRIMARY KEY (entity_id, position),
    CONSTRAINT fk_attribute_entity
        FOREIGN KEY (entity_id) REFERENCES world_entity (id) ON DELETE CASCADE
);
