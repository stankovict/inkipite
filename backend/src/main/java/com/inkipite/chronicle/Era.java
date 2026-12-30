package com.inkipite.chronicle;

import jakarta.persistence.*;
import java.util.UUID;

/** An age of the world, e.g. "before the Ash". Eras are kept in order by position. */
@Entity
@Table(name = "era")
public class Era {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false, updatable = false)
    private UUID projectId;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false)
    private int position;

    /** years run backwards, like years before Christ: 300 comes before 20 */
    @Column(name = "counts_down", nullable = false)
    private boolean countsDown;

    protected Era() {
    }

    public Era(UUID projectId, String name, int position, boolean countsDown) {
        this.projectId = projectId;
        this.name = name;
        this.position = position;
        this.countsDown = countsDown;
    }

    public void update(String name, boolean countsDown) {
        this.name = name;
        this.countsDown = countsDown;
    }

    public void moveTo(int position) {
        this.position = position;
    }

    public UUID getId() { return id; }
    public UUID getProjectId() { return projectId; }
    public String getName() { return name; }
    public int getPosition() { return position; }
    public boolean isCountsDown() { return countsDown; }
}
