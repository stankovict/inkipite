package com.inkipite.chronicle;

import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.shared.exception.BadRequestException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityManager;

import java.util.List;
import java.util.Set;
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

    @Autowired
    private EntityManager entityManager;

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
    void putsAnEventWithoutEraAndYearAtTheVeryEnd() {
        event(null, null, "E");
        assertEquals(List.of("A1", "A2", "B0", "B", "C", "D", "E"), titles());
    }

    @Test
    void turnsTheOrderAroundWhenAnEraStartsCountingDown() {
        chronicle.updateEra(afterAsh.id(), new EraRequest("Posle Pepela", true));
        assertEquals(List.of("A1", "A2", "B", "B0", "C", "D"), titles());
    }

    @Test
    void keepsTheEventsOfARemovedEraAfterTheOthers() {
        chronicle.deleteEra(beforeAsh.id());
        // the database empties the era of its events; a new request reads them fresh, as here
        entityManager.flush();
        entityManager.clear();
        List<String> titles = titles();
        assertEquals(6, titles.size());
        assertEquals(List.of("B0", "B", "C"), titles.subList(0, 3));
        assertEquals(Set.of("A1", "A2", "D"), Set.copyOf(titles.subList(3, 6)));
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
