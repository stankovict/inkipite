package com.inkipite.world;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record WorldEntityRequest(
        @NotNull EntityType type,
        @NotBlank @Size(max = 200) String name,
        @Size(max = 300) String epithet,
        @Size(max = 100000) String content,
        @Valid @Size(max = 50) List<AttributeDto> attributes
) {
}
