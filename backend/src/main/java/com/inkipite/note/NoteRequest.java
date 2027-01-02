package com.inkipite.note;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

/** createdAt is given only by an import, so a note keeps the day it was written; otherwise it is now */
public record NoteRequest(@NotBlank @Size(max = 1000) String text, LocalDateTime createdAt) {
}
