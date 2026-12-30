package com.inkipite.note;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

/** A short note in the margin of an entry's page, or of the book's first page (entityId empty). */
@Entity
@Table(name = "margin_note")
public class MarginNote {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Column(name = "entity_id", updatable = false)
    private UUID entityId;

    @Column(nullable = false, length = 1000)
    private String text;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected MarginNote() {
    }

    public MarginNote(UUID projectId, UUID entityId, String text) {
        this.projectId = projectId;
        this.entityId = entityId;
        this.text = text;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public void changeText(String text) {
        this.text = text;
    }

    public UUID getId() { return id; }
    public UUID getProjectId() { return projectId; }
    public UUID getEntityId() { return entityId; }
    public String getText() { return text; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
