package com.inkipite.note;

import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.world.EntityType;
import com.inkipite.world.WorldEntityRequest;
import com.inkipite.world.WorldEntityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** the chapter of margin notes reads the whole book at once; each test is rolled back at the end */
@SpringBootTest
@Transactional
class MarginNoteServiceTest {

    @Autowired
    private MarginNoteService notes;

    @Autowired
    private WorldEntityService entities;

    @Autowired
    private ProjectService projects;

    @Test
    void allInBookHasEveryMarginAndSaysWhose() {
        UUID book = projects.create(new ProjectRequest("Slana obala", null)).id();
        UUID ilka = entities.create(book, new WorldEntityRequest(EntityType.CHARACTER, "Ilka", null, null, List.of())).id();
        notes.addToBook(book, "proveriti godine");
        notes.addToEntity(ilka, "  levoruka?  ");
        UUID other = projects.create(new ProjectRequest("Druga knjiga", null)).id();
        notes.addToBook(other, "ne pripada ovde");

        List<BookNoteDto> all = notes.allInBook(book);

        assertEquals(2, all.size());
        assertNull(all.get(0).entityId());
        assertEquals(ilka, all.get(1).entityId());
        assertEquals("levoruka?", all.get(1).text());
    }

    @Test
    void anImportedNoteKeepsTheDayItWasWrittenButNeverOneToCome() {
        UUID book = projects.create(new ProjectRequest("Stare beleške", null)).id();
        java.time.LocalDateTime then = java.time.LocalDateTime.of(2025, 3, 14, 9, 30);
        assertEquals(then, notes.addToBook(book, "iz uvoza", then).createdAt());
        java.time.LocalDateTime later = java.time.LocalDateTime.now().plusYears(1);
        assertEquals(true, notes.addToBook(book, "iz budućnosti", later).createdAt().isBefore(later));
    }
}
