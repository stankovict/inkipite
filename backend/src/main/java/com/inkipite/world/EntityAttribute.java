package com.inkipite.world;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One line of facts about an entity, e.g. "narod" = "Severnjaci". */
@Embeddable
public class EntityAttribute {

    @Column(name = "attr_label", nullable = false, length = 100)
    private String label;

    @Column(name = "attr_value", length = 1000)
    private String value;

    protected EntityAttribute() {
    }

    public EntityAttribute(String label, String value) {
        this.label = label;
        this.value = value;
    }

    public String getLabel() { return label; }
    public String getValue() { return value; }
}
