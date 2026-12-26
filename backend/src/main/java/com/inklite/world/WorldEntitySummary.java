package com.inklite.world;

import java.util.UUID;

/** The short form used in lists: enough to show a line in the table of contents. */
public record WorldEntitySummary(UUID id, EntityType type, String name, String epithet) {

    static WorldEntitySummary from(WorldEntity entity) {
        return new WorldEntitySummary(entity.getId(), entity.getType(), entity.getName(), entity.getEpithet());
    }
}
