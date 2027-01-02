package com.inkipite.web;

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

/** the web's layout lives in the book: written whole, gone with its character, and only for this book */
@SpringBootTest
@Transactional
class WebPinServiceTest {

    @Autowired
    private WebPinService pins;

    @Autowired
    private WorldEntityService entities;

    @Autowired
    private ProjectService projects;

    @Autowired
    private jakarta.persistence.EntityManager em;

    private UUID character(UUID book, String name) {
        return entities.create(book, new WorldEntityRequest(EntityType.CHARACTER, name, null, null, List.of())).id();
    }

    @Test
    void theLayoutIsWrittenWholeAndLeavesWithItsCharacter() {
        UUID book = projects.create(new ProjectRequest("Mreža", null)).id();
        UUID ilka = character(book, "Ilka");
        UUID vuk = character(book, "Vuk");
        pins.replace(book, List.of(new WebPinDto(ilka, 10, 20), new WebPinDto(vuk, 30, 40)));
        pins.replace(book, List.of(new WebPinDto(ilka, 11, 21)));
        assertEquals(List.of(new WebPinDto(ilka, 11, 21)), pins.forBook(book));

        pins.replace(book, List.of(new WebPinDto(ilka, 1, 2), new WebPinDto(vuk, 3, 4)));
        entities.delete(vuk);
        // in the app each request ends its transaction; here the deletion is sent to the database by hand
        em.flush();
        assertEquals(List.of(new WebPinDto(ilka, 1, 2)), pins.forBook(book));
    }

    @Test
    void placesForEntriesNotInTheBookAreLeftOutAndTheRestIsKept() {
        UUID book = projects.create(new ProjectRequest("Prva", null)).id();
        UUID other = projects.create(new ProjectRequest("Druga", null)).id();
        UUID ilka = character(book, "Ilka");
        UUID stranger = character(other, "Stranac");
        UUID deleted = UUID.randomUUID();
        assertEquals(List.of(new WebPinDto(ilka, 5, 6)), pins.replace(book, List.of(
                new WebPinDto(stranger, 1, 1), new WebPinDto(deleted, 2, 2), new WebPinDto(ilka, 5, 6),
                new WebPinDto(ilka, Double.NaN, 0))));
    }
}
