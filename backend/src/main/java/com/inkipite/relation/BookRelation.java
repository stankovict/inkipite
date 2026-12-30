package com.inkipite.relation;

import com.inkipite.world.EntityType;

import java.util.UUID;

/** A link in the list of all links of a book. */
public record BookRelation(
        UUID id,
        UUID sourceId,
        String sourceName,
        EntityType sourceType,
        String label,
        String inverseLabel,
        UUID targetId,
        String targetName,
        EntityType targetType,
        String note,
        boolean oneWay
) {
}
