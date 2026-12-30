package com.inkipite.map;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

/** A mark on the book's map that points to an entry. x and y are fractions (0..1) of the picture. */
@Entity
@Table(name = "map_marker")
public class MapMarker {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Column(name = "entity_id", nullable = false, updatable = false)
    private UUID entityId;

    @Column(nullable = false)
    private double x;

    @Column(nullable = false)
    private double y;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected MapMarker() {
    }

    public MapMarker(UUID projectId, UUID entityId, double x, double y) {
        this.projectId = projectId;
        this.entityId = entityId;
        this.x = x;
        this.y = y;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public void moveTo(double x, double y) {
        this.x = x;
        this.y = y;
    }

    public UUID getId() { return id; }
    public UUID getProjectId() { return projectId; }
    public UUID getEntityId() { return entityId; }
    public double getX() { return x; }
    public double getY() { return y; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
