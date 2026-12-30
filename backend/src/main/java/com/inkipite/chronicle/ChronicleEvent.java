package com.inkipite.chronicle;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

/** Something that happened in the world, placed in an era and a year, with the entries that took part. */
@Entity
@Table(name = "chronicle_event")
public class ChronicleEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Column(name = "era_id")
    private UUID eraId;

    @Column(name = "event_year")
    private Integer year;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 4000)
    private String description;

    @ElementCollection
    @CollectionTable(name = "chronicle_event_entity", joinColumns = @JoinColumn(name = "event_id"))
    @Column(name = "entity_id")
    private Set<UUID> entityIds = new LinkedHashSet<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected ChronicleEvent() {
    }

    public ChronicleEvent(UUID projectId) {
        this.projectId = projectId;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public void update(UUID eraId, Integer year, String title, String description, Set<UUID> entityIds) {
        this.eraId = eraId;
        this.year = year;
        this.title = title;
        this.description = description;
        this.entityIds.clear();
        this.entityIds.addAll(entityIds);
    }

    public UUID getId() { return id; }
    public UUID getProjectId() { return projectId; }
    public UUID getEraId() { return eraId; }
    public Integer getYear() { return year; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public Set<UUID> getEntityIds() { return entityIds; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
