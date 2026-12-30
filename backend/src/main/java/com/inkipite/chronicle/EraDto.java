package com.inkipite.chronicle;

import java.util.UUID;

public record EraDto(UUID id, String name, int position, boolean countsDown) {

    static EraDto from(Era era) {
        return new EraDto(era.getId(), era.getName(), era.getPosition(), era.isCountsDown());
    }
}
