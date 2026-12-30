package com.inkipite.project;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "project")
public class Project {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 2000)
    private String description;

    @Column(name = "cover_image_path", length = 500)
    private String coverImagePath;

    @Column(name = "map_image_path", length = 500)
    private String mapImagePath;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected Project() {
    }

    public Project(String name, String description) {
        this.name = name;
        this.description = description;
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

    public void update(String name, String description) {
        this.name = name;
        this.description = description;
    }

    // a new picture of the same type keeps the same path, so nothing else would change;
    // the new updatedAt changes the picture's address (?v=...) and the browser shows the new one
    public void changeCover(String coverImagePath) {
        this.coverImagePath = coverImagePath;
        this.updatedAt = LocalDateTime.now();
    }

    public void changeMap(String mapImagePath) {
        this.mapImagePath = mapImagePath;
        this.updatedAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getCoverImagePath() { return coverImagePath; }
    public String getMapImagePath() { return mapImagePath; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
