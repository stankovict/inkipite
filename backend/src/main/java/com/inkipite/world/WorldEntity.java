package com.inkipite.world;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Anything that lives in the world: a character, a people, a place, an object...
 * Fields every entity has are columns; the rest are ordered attributes.
 */
@Entity
@Table(name = "world_entity")
public class WorldEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private EntityType type;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 300)
    private String epithet;

    @Column(length = 100000)
    private String content;

    @Column(name = "image_path", length = 500)
    private String imagePath;

    @ElementCollection
    @CollectionTable(name = "world_entity_attribute", joinColumns = @JoinColumn(name = "entity_id"))
    @OrderColumn(name = "position")
    private List<EntityAttribute> attributes = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected WorldEntity() {
    }

    public WorldEntity(UUID projectId, EntityType type) {
        this.projectId = projectId;
        this.type = type;
    }

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public void update(EntityType type, String name, String epithet, String content, List<EntityAttribute> attributes) {
        // an entry can become another kind (a legend turns out to be an object) and so move to another chapter;
        // a portrait stays stored even when the new kind shows none, so changing back loses nothing
        this.type = type;
        this.name = name;
        this.epithet = epithet;
        this.content = content;
        this.attributes.clear();
        this.attributes.addAll(attributes);
        // touching a collection alone does not always fire @PreUpdate
        this.updatedAt = LocalDateTime.now();
    }

    public void changeImage(String imagePath) {
        this.imagePath = imagePath;
        this.updatedAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getProjectId() { return projectId; }
    public EntityType getType() { return type; }
    public String getName() { return name; }
    public String getEpithet() { return epithet; }
    public String getContent() { return content; }
    public String getImagePath() { return imagePath; }
    public List<EntityAttribute> getAttributes() { return attributes; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
