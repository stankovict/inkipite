package com.inkipite.world;

import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.shared.exception.NotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** the whole picture behind a portrait stays, so it can be fitted into the arch again from the start */
@SpringBootTest
class PortraitOriginalTest {

    @Autowired
    private WorldEntityService entities;

    @Autowired
    private ProjectService projects;

    private static MockMultipartFile file(String name, String type, String bytes) {
        return new MockMultipartFile(name, "x", type, bytes.getBytes());
    }

    private static byte[] read(com.inkipite.project.StoredImage image) throws Exception {
        try (var in = image.resource().getInputStream()) {
            return in.readAllBytes();
        }
    }

    @Test
    void theOriginalIsKeptThroughRefittingAndGoesWithThePortrait() throws Exception {
        UUID book = projects.create(new ProjectRequest("Portreti", null)).id();
        UUID ilka = entities.create(book, new WorldEntityRequest(EntityType.CHARACTER, "Ilka", null, null, List.of())).id();

        entities.uploadPortrait(ilka, file("file", "image/jpeg", "isecak-1"), file("original", "image/png", "ceo-portret"));
        assertArrayEquals("ceo-portret".getBytes(), read(entities.getPortraitOriginal(ilka)));
        assertEquals("image/png", entities.getPortraitOriginal(ilka).contentType());

        // fitted again: only the cut changes, the whole picture stays
        entities.uploadPortrait(ilka, file("file", "image/jpeg", "isecak-2"), null);
        assertArrayEquals("isecak-2".getBytes(), read(entities.getPortrait(ilka)));
        assertArrayEquals("ceo-portret".getBytes(), read(entities.getPortraitOriginal(ilka)));

        // a new picture in another format replaces the old whole one
        entities.uploadPortrait(ilka, file("file", "image/jpeg", "isecak-3"), file("original", "image/webp", "nova-slika"));
        assertArrayEquals("nova-slika".getBytes(), read(entities.getPortraitOriginal(ilka)));

        entities.deletePortrait(ilka);
        assertThrows(NotFoundException.class, () -> entities.getPortraitOriginal(ilka));
    }

    @Test
    void aPortraitFromBeforeOriginalsWereKeptIsItsOwnOriginal() throws Exception {
        UUID book = projects.create(new ProjectRequest("Stari portreti", null)).id();
        UUID una = entities.create(book, new WorldEntityRequest(EntityType.CHARACTER, "Una", null, null, List.of())).id();
        entities.uploadPortrait(una, file("file", "image/jpeg", "samo-isecak"), null);
        assertArrayEquals("samo-isecak".getBytes(), read(entities.getPortraitOriginal(una)));
    }
}
