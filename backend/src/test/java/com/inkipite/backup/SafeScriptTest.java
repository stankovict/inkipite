package com.inkipite.backup;

import com.inkipite.chronicle.ChronicleService;
import com.inkipite.chronicle.EraRequest;
import com.inkipite.chronicle.EventRequest;
import com.inkipite.map.MapMarkerService;
import com.inkipite.map.MarkerRequest;
import com.inkipite.note.MarginNoteService;
import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.relation.RelationRequest;
import com.inkipite.relation.RelationshipService;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.web.WebPinDto;
import com.inkipite.web.WebPinService;
import com.inkipite.world.EntityType;
import com.inkipite.world.WorldEntityRequest;
import com.inkipite.world.WorldEntityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** what a copy may run when restored: everything H2 writes for Inkipite, and nothing that reaches outside */
@SpringBootTest
@Transactional
class SafeScriptTest {

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ProjectService projects;

    @Autowired
    private WorldEntityService entities;

    @Autowired
    private ChronicleService chronicle;

    @Autowired
    private RelationshipService relations;

    @Autowired
    private MapMarkerService markers;

    @Autowired
    private MarginNoteService notes;

    @Autowired
    private WebPinService pins;

    private String script() {
        return String.join("\n", jdbc.queryForList("SCRIPT", String.class));
    }

    @Test
    void aCopyInkipiteMakesPassesEvenWithLongAndUnusualText() {
        UUID book = projects.create(new ProjectRequest("Slana obala", "Opis sa 'navodnicima' i -- crticama; /* i ovim */")).id();
        String long_ = "Đorđe je rekao: 'ne', pa „da“ — 한글 😀\n".repeat(2500);
        UUID djordje = entities.create(book, new WorldEntityRequest(EntityType.CHARACTER, "Đorđe", "ko'gog", long_, List.of())).id();
        UUID luka = entities.create(book, new WorldEntityRequest(EntityType.LOCATION, "Luka", null, "", List.of())).id();
        // every table, so each kind of value SCRIPT writes is in the copy: doubles, negative years, dates, booleans
        UUID era = chronicle.addEra(book, new EraRequest("pre Plavljenja", true)).id();
        chronicle.addEvent(book, new EventRequest(era, -2147483648, "Prvi galeb", "[[Đorđe]] -- /* */", List.of(djordje)));
        relations.create(djordje, new RelationRequest(luka, "other", "rodom iz", "rodno mesto", "bez 'reke'", true));
        markers.create(book, new MarkerRequest(luka, 1.5E-7, 0.999));
        notes.addToEntity(djordje, "proveriti; -- da li", LocalDateTime.of(2026, 12, 31, 23, 59));
        notes.addToBook(book, "/* beleška */");
        pins.replace(book, List.of(new WebPinDto(djordje, -12.25, 1e9)));
        assertDoesNotThrow(() -> SafeScript.check(script()));
    }

    @Test
    void anythingThatReachesOutsideTheDatabaseIsRefused() {
        String copy = script();
        for (String evil : List.of(
                "CALL FILE_WRITE('x', '/tmp/DOKAZ.txt');",
                "INSERT INTO \"PUBLIC\".\"PROJECT\" VALUES (FILE_READ('/etc/passwd'));",
                "CREATE ALIAS X AS $$ String x() { return \"\"; } $$;",
                "CREATE ALIAS X FOR \"java.lang.Runtime.getRuntime\";",
                "SELECT CSVWRITE('/tmp/x.csv', 'SELECT 1');",
                "CREATE TRIGGER T BEFORE INSERT ON \"PUBLIC\".\"PROJECT\" CALL \"x.Y\";",
                "RUNSCRIPT FROM '/tmp/other.sql';",
                "ALTER TABLE \"PUBLIC\".\"PROJECT\" ADD CONSTRAINT C CHECK (FILE_WRITE('x','y') > 0);",
                "INSERT INTO \"PUBLIC\".\"PROJECT\" SELECT * FROM \"PUBLIC\".\"PROJECT\";",
                "SET SCHEMA_SEARCH_PATH x;",
                "INSERT INTO \"PUBLIC\".\"PROJECT\" VALUES ('a' /* unclosed",
                // H2 ends a line comment at a lone \r, so what follows it runs
                "-- komentar\rCALL FILE_WRITE(X'6869', '/tmp/P2.txt');",
                // a function called by its quoted name
                "CREATE TABLE \"X3\" AS VALUES (\"FILE_WRITE\"(X'6869', '/tmp/P3.txt'));",
                "CREATE TABLE \"X4\"(\"A\" BINARY VARYING(10) DEFAULT \"FILE_WRITE\"(X'6869', '/tmp/P4.txt'));",
                "INSERT INTO \"PUBLIC\".\"PROJECT\" VALUES (\"FILE_WRITE\"(X'6869', '/tmp/P5.txt'));",
                "CREATE TABLE \"X5\"(\"A\" INT DEFAULT 1 + \"RAND\"());",
                "CREATE TABLE \"X6\"(\"A\" INT) ENGINE \"java.lang.Object\";",
                "CREATE TABLE \"X7\"(\"A\" INT GENERATED ALWAYS AS (1));",
                "/* nested /* */ CALL FILE_WRITE('x', '/tmp/P6.txt'); */",
                "\u000BCALL FILE_WRITE('x', '/tmp/P7.txt');")) {
            assertThrows(BadRequestException.class, () -> SafeScript.check(copy + "\n" + evil), evil);
        }
    }

    @Test
    void h2ItselfLoadsNoClassButItsOwn() {
        // the second wall, behind the check above: even a statement that got through could not load a class
        var e = assertThrows(Exception.class, () -> jdbc.execute("CREATE TABLE \"X9\"(\"A\" INT) ENGINE \"java.lang.Object\""));
        assertTrue(String.valueOf(rootCause(e).getMessage()).contains("90134"), () -> rootCause(e).getMessage());
    }

    private static Throwable rootCause(Throwable t) {
        while (t.getCause() != null) {
            t = t.getCause();
        }
        return t;
    }
}
