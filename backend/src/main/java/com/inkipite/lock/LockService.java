package com.inkipite.lock;

import com.inkipite.shared.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The optional password before the books. Without the file "lozinka" nothing is locked, as before.
 * With it, the server answers only to a browser that gave the password: that browser gets a key
 * (a random token in a cookie), good until it has been unused for half an hour, or the app stops.
 *
 * The password lives in its own file, not in the database: no migration, and restoring a backup
 * neither brings back an old password nor takes the current one away. Forgotten, the file is
 * deleted while Inkipite is off; whoever can delete it can read the books anyway.
 */
@Service
public class LockService {

    static final int MIN_LENGTH = 4;
    /** after this many wrong guesses in a row, no more for half a minute */
    private static final int TRIES = 5;
    private static final Duration WAIT = Duration.ofSeconds(30);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final Path file;
    private final Duration idle;
    private final Map<String, Instant> keys = new ConcurrentHashMap<>();
    private volatile String hash;
    private int wrongInARow;
    private Instant blockedUntil = Instant.MIN;
    Clock clock = Clock.systemUTC();
    /** a wrong guess costs a little time, so trying many by hand or by program is slow */
    long wrongPause = 400;

    public LockService(@Value("${inkipite.lock-file}") String lockFile,
                       @Value("${inkipite.lock-idle-minutes:30}") int idleMinutes) {
        this.file = Path.of(lockFile);
        this.idle = Duration.ofMinutes(idleMinutes);
        this.hash = read(file);
    }

    public boolean isSet() {
        return hash != null;
    }

    /** whether this key opens the books now; using it keeps it good for another half hour */
    public boolean isOpen(String key) {
        if (key == null) {
            return false;
        }
        Instant now = clock.instant();
        Instant last = keys.get(key);
        if (last == null || last.plus(idle).isBefore(now)) {
            keys.remove(key);
            return false;
        }
        keys.put(key, now);
        return true;
    }

    /** a new key for the right password */
    public String open(String password) {
        check(password);
        return newKey();
    }

    public void close(String key) {
        if (key != null) {
            keys.remove(key);
        }
    }

    /**
     * Sets or changes the password. Every browser that had the books open has to give the new one;
     * the one that changed it gets a new key at once.
     */
    public String setPassword(String current, String password) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw new BadRequestException("A password needs at least " + MIN_LENGTH + " characters");
        }
        if (isSet()) {
            check(current);
        }
        String next = PasswordHash.of(password);
        write(file, next);
        hash = next;
        keys.clear();
        return newKey();
    }

    public void remove(String current) {
        check(current);
        try {
            Files.deleteIfExists(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        hash = null;
        keys.clear();
    }

    private synchronized void check(String password) {
        Instant now = clock.instant();
        if (now.isBefore(blockedUntil)) {
            throw new TooManyTriesException();
        }
        String stored = hash;
        if (stored != null && password != null && PasswordHash.matches(password, stored)) {
            wrongInARow = 0;
            return;
        }
        if (++wrongInARow >= TRIES) {
            wrongInARow = 0;
            blockedUntil = now.plus(WAIT);
        }
        pause();
        throw new WrongPasswordException();
    }

    private String newKey() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String key = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        keys.put(key, clock.instant());
        return key;
    }

    private void pause() {
        try {
            Thread.sleep(wrongPause);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static String read(Path file) {
        try {
            if (!Files.isRegularFile(file)) {
                return null;
            }
            String text = Files.readString(file, StandardCharsets.UTF_8).trim();
            return text.isEmpty() ? null : text;
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read " + file, e);
        }
    }

    /** written next to the old one and moved over it, so a crash never leaves half a file */
    private static void write(Path file, String text) {
        try {
            Files.createDirectories(file.toAbsolutePath().getParent());
            Path next = file.resolveSibling(file.getFileName() + ".novo");
            Files.writeString(next, text + "\n", StandardCharsets.UTF_8);
            try {
                // only its owner can read it (Linux); Windows keeps a user's folder private by itself
                Files.setPosixFilePermissions(next, PosixFilePermissions.fromString("rw-------"));
            } catch (UnsupportedOperationException ignored) {
                // not a POSIX file system
            }
            Files.move(next, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot write " + file, e);
        }
    }

    static class WrongPasswordException extends RuntimeException {
        WrongPasswordException() {
            super("The password is not right");
        }
    }

    static class TooManyTriesException extends RuntimeException {
        TooManyTriesException() {
            super("Too many tries; wait half a minute");
        }
    }
}
