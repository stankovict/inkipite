package com.inkipite.web;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.UUID;

/** A character's place in the web of characters, where it was dragged to; one per character. */
@Entity
@Table(name = "web_pin")
public class WebPin {

    @Id
    @Column(name = "entity_id")
    private UUID entityId;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Column(nullable = false)
    private double x;

    @Column(nullable = false)
    private double y;

    protected WebPin() {
    }

    public WebPin(UUID entityId, UUID projectId, double x, double y) {
        this.entityId = entityId;
        this.projectId = projectId;
        this.x = x;
        this.y = y;
    }

    public UUID getEntityId() { return entityId; }
    public UUID getProjectId() { return projectId; }
    public double getX() { return x; }
    public double getY() { return y; }
}
