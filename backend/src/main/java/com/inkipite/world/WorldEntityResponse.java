package com.inkipite.world;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record WorldEntityResponse(
        UUID id,
        UUID projectId,
        EntityType type,
        String name,
        String epithet,
        String content,
        String imagePath,
        List<AttributeDto> attributes,
        List<EntityImageDto> images,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    static WorldEntityResponse from(WorldEntity entity, List<EntityImage> images) {
        return new WorldEntityResponse(
                entity.getId(),
                entity.getProjectId(),
                entity.getType(),
                entity.getName(),
                entity.getEpithet(),
                entity.getContent(),
                entity.getImagePath(),
                entity.getAttributes().stream().map(AttributeDto::from).toList(),
                images.stream().map(EntityImageDto::from).toList(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
