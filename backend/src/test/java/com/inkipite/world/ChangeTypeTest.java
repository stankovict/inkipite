package com.inkipite.world;

import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class ChangeTypeTest {

    @Autowired
    private ProjectService projects;

    @Autowired
    private WorldEntityService entities;

    @Test
    void savingWithAnotherKindMovesTheEntryToThatKind() {
        UUID book = projects.create(new ProjectRequest("Change of kind", "")).id();
        WorldEntityResponse legend = entities.create(book,
                new WorldEntityRequest(EntityType.LORE, "Kompas", null, null, List.of()));

        WorldEntityResponse saved = entities.update(legend.id(),
                new WorldEntityRequest(EntityType.OBJECT, "Kompas", null, null, List.of()));

        assertEquals(EntityType.OBJECT, saved.type());
        assertTrue(entities.findAll(book, List.of(EntityType.OBJECT)).stream().anyMatch(e -> e.id().equals(legend.id())));
        assertTrue(entities.findAll(book, List.of(EntityType.LORE)).isEmpty());
    }
}
