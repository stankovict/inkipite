package com.inkipite.shared.media;

import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/**
 * A file is first written whole under a temporary name, then moved to its real name in one step.
 * If writing fails halfway (a full disk, a crash), the real file is either the old one or the new one,
 * never half of each.
 */
public final class SafeFiles {

    private SafeFiles() {
    }

    /** puts a finished temporary file in place of the target, replacing what was there */
    public static void replace(Path temporary, Path target) throws IOException {
        try {
            Files.move(temporary, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException e) {
            // both files are in the same folder, so this is rare; a plain move is still far safer than writing in place
            Files.move(temporary, target, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    /** removes a leftover temporary file; a failure here must not hide the error that caused it */
    public static void deleteQuietly(Path file) {
        if (file == null) {
            return;
        }
        try {
            Files.deleteIfExists(file);
        } catch (IOException ignored) {
            // nothing more to do; the leftover is harmless and is cleaned up next time
        }
    }
}
