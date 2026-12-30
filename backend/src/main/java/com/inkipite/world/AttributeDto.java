package com.inkipite.world;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AttributeDto(
        @NotBlank @Size(max = 100) String label,
        @Size(max = 1000) String value
) {
    static AttributeDto from(EntityAttribute attribute) {
        return new AttributeDto(attribute.getLabel(), attribute.getValue());
    }

    EntityAttribute toAttribute() {
        return new EntityAttribute(label.trim(), value == null ? null : value.trim());
    }
}
