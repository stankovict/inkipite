package com.inkipite.world;

import jakarta.validation.constraints.Size;

public record CaptionRequest(@Size(max = 300) String caption) {
}
