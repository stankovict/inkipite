package com.inkipite.chronicle;

import com.inkipite.world.EntityType;

import java.util.List;
import java.util.UUID;

public record EventDto(
        UUID id,
        UUID eraId,
        String eraName,
        Integer year,
        String title,
        String description,
        List<Participant> entities
) {
    /** an entry that took part in the event */
    public record Participant(UUID id, String name, EntityType type) {
    }
}
