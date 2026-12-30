package com.inkipite.world;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class NameOrderTest {

    @Test
    void capitalAndSmallLettersAreSortedTogether() {
        List<String> sorted = List.of("Bata", "aaaa", "Aauau", "cmarulja").stream()
                .sorted(WorldEntityService.nameOrder())
                .toList();
        assertEquals(List.of("aaaa", "Aauau", "Bata", "cmarulja"), sorted);
    }

    @Test
    void lettersWithMarksStayNextToTheirPlainLetter() {
        // the database would put Čika after Zora; a reader looks for it among the c's
        List<String> sorted = List.of("Zora", "Čika", "Cvet", "Dara").stream()
                .sorted(WorldEntityService.nameOrder())
                .toList();
        assertEquals(List.of("Cvet", "Čika", "Dara", "Zora"), sorted);
    }
}
