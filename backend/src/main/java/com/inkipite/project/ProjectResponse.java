package com.inkipite.project;

import java.time.LocalDateTime;
import java.util.UUID;

public record ProjectResponse(
        UUID id,
        String name,
        String description,
        String coverImagePath,
        String mapImagePath,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    static ProjectResponse from(Project project) {
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                project.getCoverImagePath(),
                project.getMapImagePath(),
                project.getCreatedAt(),
                project.getUpdatedAt()
        );
    }
}
