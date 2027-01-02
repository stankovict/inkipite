package com.inkipite.lock;

import com.inkipite.shared.exception.BadRequestException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** the password file, the keys and their half hour, and the pause after wrong guesses */
class LockServiceTest {

    @TempDir
    Path dir;

    private Path file;
    private Instant now = Instant.parse("2027-01-02T12:00:00Z");

    @BeforeEach
    void setUp() {
        file = dir.resolve("lozinka");
    }

    private LockService service() {
        LockService lock = new LockService(file.toString(), 30);
        lock.wrongPause = 0;
        lock.clock = new Clock() {
            @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId zone) { return this; }
            @Override public Instant instant() { return now; }
        };
        return lock;
    }

    @Test
    void withoutTheFileNothingIsLocked() {
        assertFalse(service().isSet());
    }

    @Test
    void keepsOnlyTheHashAndReadsItAgainAfterARestart() throws Exception {
        service().setPassword(null, "so i mapa");
        String text = Files.readString(file);
        assertFalse(text.contains("so i mapa"));
        assertTrue(text.startsWith("pbkdf2-sha256$"));

        LockService again = service();
        assertTrue(again.isSet());
        assertThrows(LockService.WrongPasswordException.class, () -> again.open("so i karta"));
        assertDoesNotThrow(() -> again.open("so i mapa"));
    }

    @Test
    void aKeyLastsHalfAnHourFromItsLastUse() {
        LockService lock = service();
        String key = lock.setPassword(null, "tajna");
        now = now.plus(Duration.ofMinutes(29));
        assertTrue(lock.isOpen(key));
        now = now.plus(Duration.ofMinutes(29));
        assertTrue(lock.isOpen(key), "used a minute ago, so still good");
        now = now.plus(Duration.ofMinutes(31));
        assertFalse(lock.isOpen(key));
        assertFalse(lock.isOpen("made-up"));
        assertFalse(lock.isOpen(null));
    }

    @Test
    void changingNeedsTheCurrentPasswordAndClosesEveryOtherBrowser() {
        LockService lock = service();
        String first = lock.setPassword(null, "tajna");
        assertThrows(LockService.WrongPasswordException.class, () -> lock.setPassword("pogrešna", "nova lozinka"));
        assertThrows(LockService.WrongPasswordException.class, () -> lock.setPassword(null, "nova lozinka"));

        String second = lock.setPassword("tajna", "nova lozinka");
        assertFalse(lock.isOpen(first));
        assertTrue(lock.isOpen(second));
        assertNotEquals(first, second);
    }

    @Test
    void aShortPasswordIsRefused() {
        assertThrows(BadRequestException.class, () -> service().setPassword(null, "abc"));
        assertFalse(Files.exists(file));
    }

    @Test
    void removingNeedsTheCurrentPasswordAndDeletesTheFile() {
        LockService lock = service();
        String key = lock.setPassword(null, "tajna");
        assertThrows(LockService.WrongPasswordException.class, () -> lock.remove("nije"));
        assertTrue(lock.isSet());

        lock.remove("tajna");
        assertFalse(lock.isSet());
        assertFalse(Files.exists(file));
        assertFalse(lock.isOpen(key));
    }

    @Test
    void afterFiveWrongGuessesEvenTheRightOneWaitsHalfAMinute() {
        LockService lock = service();
        lock.setPassword(null, "tajna");
        for (int i = 0; i < 5; i++) {
            assertThrows(LockService.WrongPasswordException.class, () -> lock.open("ne znam"));
        }
        assertThrows(LockService.TooManyTriesException.class, () -> lock.open("tajna"));
        now = now.plusSeconds(31);
        assertDoesNotThrow(() -> lock.open("tajna"));
    }
}
