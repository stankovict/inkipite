package com.inkipite.world;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * The short form used in lists: enough to show a line in the table of contents.
 * updatedAt lets a chapter list its entries by the last change, not only by name.
 */
public record WorldEntitySummary(UUID id, EntityType type, String name, String epithet, LocalDateTime updatedAt) {

    static WorldEntitySummary from(WorldEntity entity) {
        return new WorldEntitySummary(entity.getId(), entity.getType(), entity.getName(), entity.getEpithet(), entity.getUpdatedAt());
    }
}
