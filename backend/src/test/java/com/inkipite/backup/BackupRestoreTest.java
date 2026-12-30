package com.inkipite.backup;

import com.inkipite.project.ProjectRepository;
import com.inkipite.project.ProjectRequest;
import com.inkipite.project.ProjectService;
import com.inkipite.shared.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * Restoring a copy, on a database file in the test folder: H2's BACKUP command, which every copy
 * uses, works only on a database kept in a file, not on the in-memory one the other tests use.
 */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:file:${java.io.tmpdir}/inkipite-test/restore-db/inkipite")
class BackupRestoreTest {

    @Autowired
    private BackupService backups;

    @Autowired
    private ProjectService projects;

    @Autowired
    private ProjectRepository repository;

    @Test
    void bringsBackTheBooksOfTheCopyAndKeepsTheStateBefore() {
        projects.create(new ProjectRequest("Before the copy", ""));
        long inCopy = repository.count();
        BackupInfo copy = backups.create();

        projects.create(new ProjectRequest("After the copy", ""));
        assertEquals(inCopy + 1, repository.count());

        BackupInfo before = backups.restore(copy.fileName());

        assertEquals(inCopy, repository.count());
        assertNotEquals(copy.fileName(), before.fileName());

        // and the restore itself can be undone from the copy made just before it
        backups.restore(before.fileName());
        assertEquals(inCopy + 1, repository.count());
    }

    @Test
    void refusesSomethingThatIsNotACopyAndChangesNothing() {
        long count = repository.count();
        byte[] notAZip = "just some text".getBytes(StandardCharsets.UTF_8);

        assertThrows(BadRequestException.class, () -> backups.restoreUpload(new ByteArrayInputStream(notAZip)));
        assertEquals(count, repository.count());
    }
}
