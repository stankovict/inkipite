package com.inkipite.backup;

import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.world.EntityType;
import com.inkipite.world.WorldEntityRequest;
import com.inkipite.world.WorldEntityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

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

    private String script() {
        return String.join("\n", jdbc.queryForList("SCRIPT", String.class));
    }

    @Test
    void aCopyInkipiteMakesPassesEvenWithLongAndUnusualText() {
        UUID book = projects.create(new ProjectRequest("Slana obala", "Opis sa 'navodnicima' i -- crticama; /* i ovim */")).id();
        String long_ = "Đorđe je rekao: 'ne', pa „da“ — 한글 😀\n".repeat(2500);
        entities.create(book, new WorldEntityRequest(EntityType.CHARACTER, "Đorđe", "ko'gog", long_, List.of()));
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
                "INSERT INTO \"PUBLIC\".\"PROJECT\" VALUES ('a' /* unclosed")) {
            assertThrows(BadRequestException.class, () -> SafeScript.check(copy + "\n" + evil), evil);
        }
    }
}
