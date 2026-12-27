package com.inklite.map;

import com.inklite.world.EntityType;

import java.util.UUID;

public record MarkerDto(UUID id, UUID entityId, String entityName, EntityType entityType, double x, double y) {
}
