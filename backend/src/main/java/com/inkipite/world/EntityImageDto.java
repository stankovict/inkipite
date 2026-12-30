package com.inkipite.world;

import java.util.UUID;

public record EntityImageDto(UUID id, String caption) {

    static EntityImageDto from(EntityImage image) {
        return new EntityImageDto(image.getId(), image.getCaption());
    }
}
