package com.inklite.chronicle;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EraRequest(@NotBlank @Size(max = 100) String name, boolean countsDown) {
}
