-- eras of the world, in order; an era that counts down has years like "300 before the Ash" (bigger = earlier)
CREATE TABLE era (
    id           UUID PRIMARY KEY,
    project_id   UUID          NOT NULL,
    name         VARCHAR(100)  NOT NULL,
    position     INTEGER       NOT NULL,
    counts_down  BOOLEAN       DEFAULT FALSE NOT NULL,
    CONSTRAINT fk_era_project FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE
);

CREATE INDEX idx_era_project ON era (project_id, position);

-- events of the chronicle; year may be empty when it is not known
CREATE TABLE chronicle_event (
    id           UUID PRIMARY KEY,
    project_id   UUID           NOT NULL,
    era_id       UUID,
    event_year   INTEGER,
    title        VARCHAR(200)   NOT NULL,
    description  VARCHAR(4000),
    created_at   TIMESTAMP      NOT NULL,
    CONSTRAINT fk_event_project FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE,
    CONSTRAINT fk_event_era FOREIGN KEY (era_id) REFERENCES era (id) ON DELETE SET NULL
);

CREATE INDEX idx_event_project ON chronicle_event (project_id);

-- who and what took part in an event
CREATE TABLE chronicle_event_entity (
    event_id   UUID  NOT NULL,
    entity_id  UUID  NOT NULL,
    PRIMARY KEY (event_id, entity_id),
    CONSTRAINT fk_event_entity_event FOREIGN KEY (event_id) REFERENCES chronicle_event (id) ON DELETE CASCADE,
    CONSTRAINT fk_event_entity_entity FOREIGN KEY (entity_id) REFERENCES world_entity (id) ON DELETE CASCADE
);

CREATE INDEX idx_event_entity_entity ON chronicle_event_entity (entity_id);
