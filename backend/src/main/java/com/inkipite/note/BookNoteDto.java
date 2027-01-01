package com.inkipite.note;

import java.time.LocalDateTime;
import java.util.UUID;

/** a note with whose margin it is in; entityId is null for the book's first page */
public record BookNoteDto(UUID id, UUID entityId, String text, LocalDateTime createdAt) {

    static BookNoteDto from(MarginNote note) {
        return new BookNoteDto(note.getId(), note.getEntityId(), note.getText(), note.getCreatedAt());
    }
}
