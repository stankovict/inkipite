package com.inkipite.chronicle;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record EventRequest(
        UUID eraId,
        Integer year,
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String description,
        List<UUID> entityIds
) {
}
