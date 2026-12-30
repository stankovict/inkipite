package com.inkipite.chronicle;

import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

/** all eras of a book, in their new order */
public record EraOrderRequest(@NotNull List<UUID> ids) {
}
