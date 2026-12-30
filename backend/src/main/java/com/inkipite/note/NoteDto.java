package com.inkipite.note;

import java.time.LocalDateTime;
import java.util.UUID;

public record NoteDto(UUID id, String text, LocalDateTime createdAt) {

    static NoteDto from(MarginNote note) {
        return new NoteDto(note.getId(), note.getText(), note.getCreatedAt());
    }
}
