package com.inkipite.relation;

import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.world.EntityType;
import com.inkipite.world.WorldEntityRequest;
import com.inkipite.world.WorldEntityService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** how a link looks from each of its two entries; each test is rolled back at the end */
@SpringBootTest
@Transactional
class RelationshipServiceTest {

    @Autowired
    private RelationshipService relations;

    @Autowired
    private WorldEntityService entities;

    @Autowired
    private ProjectService projects;

    private UUID book;
    private UUID aurelia;
    private UUID kael;

    @BeforeEach
    void setUp() {
        book = projects.create(new ProjectRequest("Senka nad peskom", null)).id();
        aurelia = character(book, "Aurelia");
        kael = character(book, "Kael");
    }

    @Test
    void eachSideReadsItsOwnLabel() {
        relations.create(aurelia, new RelationRequest(kael, "family", "roditelj", "dete", null, false));

        RelationView fromAurelia = relations.forEntity(aurelia).getFirst();
        assertEquals("roditelj", fromAurelia.label());
        assertEquals(kael, fromAurelia.otherId());
        assertTrue(fromAurelia.outgoing());

        RelationView fromKael = relations.forEntity(kael).getFirst();
        assertEquals("dete", fromKael.label());
        assertEquals(aurelia, fromKael.otherId());
        assertFalse(fromKael.outgoing());
    }

    @Test
    void withoutAnInverseLabelBothSidesUseTheSame() {
        relations.create(aurelia, new RelationRequest(kael, "enemy", "neprijatelj", " ", null, false));
        assertEquals("neprijatelj", relations.forEntity(kael).getFirst().label());
    }

    @Test
    void oneWayLinkIsHiddenOnTheTargetsSide() {
        relations.create(aurelia, new RelationRequest(kael, "other", "tajno prati", null, null, true));

        assertEquals(1, relations.forEntity(aurelia).size());
        assertTrue(relations.forEntity(kael).isEmpty());
        // the list of all links of the book still shows it
        assertEquals(1, relations.forProject(book).size());
    }

    @Test
    void refusesLinksToItselfOrToAnotherBook() {
        assertThrows(BadRequestException.class,
                () -> relations.create(aurelia, new RelationRequest(aurelia, "other", "sama sebi", null, null, false)));

        UUID otherBook = projects.create(new ProjectRequest("Druga knjiga", null)).id();
        UUID stranger = character(otherBook, "Stranac");
        assertThrows(BadRequestException.class,
                () -> relations.create(aurelia, new RelationRequest(stranger, "other", "zna", null, null, false)));
    }

    private UUID character(UUID projectId, String name) {
        return entities.create(projectId, new WorldEntityRequest(EntityType.CHARACTER, name, null, null, List.of())).id();
    }
}
