package com.inkipite.chronicle;

import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.shared.exception.BadRequestException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** the order of the chronicle; each test runs in a transaction that is rolled back at the end */
@SpringBootTest
@Transactional
class ChronicleServiceTest {

    @Autowired
    private ChronicleService chronicle;

    @Autowired
    private ProjectService projects;

    private UUID book;
    private EraDto beforeAsh;
    private EraDto afterAsh;

    @BeforeEach
    void setUp() {
        book = projects.create(new ProjectRequest("Senka nad peskom", null)).id();
        // counts down: 300 before the Ash comes before 20 before the Ash
        beforeAsh = chronicle.addEra(book, new EraRequest("Pre Pepela", true));
        afterAsh = chronicle.addEra(book, new EraRequest("Posle Pepela", false));

        event(afterAsh, 20, "B");
        event(beforeAsh, 300, "A1");
        event(afterAsh, null, "C");
        event(null, 5, "D");
        event(beforeAsh, 20, "A2");
        event(afterAsh, 3, "B0");
    }

    @Test
    void sortsByEraThenYearBackwardsInErasThatCountDown() {
        // unknown years come last in their era, events without an era at the very end
        assertEquals(List.of("A1", "A2", "B0", "B", "C", "D"), titles());
    }

    @Test
    void followsTheNewOrderOfEras() {
        chronicle.reorderEras(book, List.of(afterAsh.id(), beforeAsh.id()));
        assertEquals(List.of("B0", "B", "C", "A1", "A2", "D"), titles());
    }

    @Test
    void refusesAnEraOfAnotherBook() {
        UUID otherBook = projects.create(new ProjectRequest("Druga knjiga", null)).id();
        EraDto foreign = chronicle.addEra(otherBook, new EraRequest("Tuđa era", false));
        assertThrows(BadRequestException.class,
                () -> chronicle.addEvent(book, new EventRequest(foreign.id(), 1, "X", null, List.of())));
    }

    private void event(EraDto era, Integer year, String title) {
        chronicle.addEvent(book, new EventRequest(era == null ? null : era.id(), year, title, null, List.of()));
    }

    private List<String> titles() {
        return chronicle.events(book).stream().map(EventDto::title).toList();
    }
}
