CREATE TABLE entity_image (
    id          UUID PRIMARY KEY,
    entity_id   UUID          NOT NULL,
    image_path  VARCHAR(500)  NOT NULL,
    caption     VARCHAR(300),
    sort_order  INTEGER       NOT NULL,
    created_at  TIMESTAMP     NOT NULL,
    CONSTRAINT fk_entity_image_entity
        FOREIGN KEY (entity_id) REFERENCES world_entity (id) ON DELETE CASCADE
);

CREATE INDEX idx_entity_image_entity ON entity_image (entity_id, sort_order);
