package com.inkipite.world;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

/** A picture kept with an entity: a map of a place, a sketch of an object, anything. */
@Entity
@Table(name = "entity_image")
public class EntityImage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "entity_id", nullable = false, updatable = false)
    private UUID entityId;

    @Column(name = "image_path", nullable = false, length = 500)
    private String imagePath;

    @Column(length = 300)
    private String caption;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected EntityImage() {
    }

    public EntityImage(UUID entityId, String imagePath, String caption, int sortOrder) {
        this.entityId = entityId;
        this.imagePath = imagePath;
        this.caption = caption;
        this.sortOrder = sortOrder;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public void changeCaption(String caption) {
        this.caption = caption;
    }

    public UUID getId() { return id; }
    public UUID getEntityId() { return entityId; }
    public String getImagePath() { return imagePath; }
    public String getCaption() { return caption; }
    public int getSortOrder() { return sortOrder; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
