package com.inkipite.relation;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * A link between two entries of the same book, e.g. Aurelia —enemy→ Kael.
 * label is read from the source's side, inverseLabel from the target's side.
 */
@Entity
@Table(name = "relationship")
public class Relationship {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Column(name = "source_id", nullable = false, updatable = false)
    private UUID sourceId;

    @Column(name = "target_id", nullable = false, updatable = false)
    private UUID targetId;

    @Column(nullable = false, length = 40)
    private String kind;

    @Column(nullable = false, length = 100)
    private String label;

    @Column(name = "inverse_label", nullable = false, length = 100)
    private String inverseLabel;

    @Column(length = 500)
    private String note;

    /** shown only on the source entry; the target does not know about it */
    @Column(name = "one_way", nullable = false)
    private boolean oneWay;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected Relationship() {
    }

    public Relationship(UUID projectId, UUID sourceId, UUID targetId,
                        String kind, String label, String inverseLabel, String note, boolean oneWay) {
        this.projectId = projectId;
        this.sourceId = sourceId;
        this.targetId = targetId;
        this.kind = kind;
        this.label = label;
        this.inverseLabel = inverseLabel;
        this.note = note;
        this.oneWay = oneWay;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getProjectId() { return projectId; }
    public UUID getSourceId() { return sourceId; }
    public UUID getTargetId() { return targetId; }
    public String getKind() { return kind; }
    public String getLabel() { return label; }
    public String getInverseLabel() { return inverseLabel; }
    public String getNote() { return note; }
    public boolean isOneWay() { return oneWay; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
