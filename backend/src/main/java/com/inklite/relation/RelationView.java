package com.inklite.relation;

import com.inklite.world.EntityType;

import java.util.UUID;

/** A link as seen from one entry: "enemy · Kael (character)". */
public record RelationView(
        UUID id,
        String label,
        UUID otherId,
        String otherName,
        EntityType otherType,
        String note,
        boolean outgoing,
        boolean oneWay
) {
}
