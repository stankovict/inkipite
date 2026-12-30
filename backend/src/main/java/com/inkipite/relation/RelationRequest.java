package com.inkipite.relation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record RelationRequest(
        @NotNull UUID targetId,
        @NotBlank @Size(max = 40) String kind,
        @NotBlank @Size(max = 100) String label,
        @Size(max = 100) String inverseLabel,
        @Size(max = 500) String note,
        Boolean oneWay
) {
    boolean isOneWay() {
        return Boolean.TRUE.equals(oneWay);
    }
}
