package com.inkipite;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/**
 * Inkipite was called InkLite up to version 1.2 and kept everything in ~/inklite. On the first start
 * after the rename the books, pictures, backups and the window's settings move to ~/inkipite, so
 * nobody has to move anything by hand. Whatever already exists in the new folder is left alone,
 * and the old app/ folder stays behind for the old version to be removed.
 */
final class OldFolder {

    private static final List<String> MOVED = List.of("data", "media", "backups", "window");

    private OldFolder() {
    }

    static void moveIn(Path home) {
        Path old = home.resolve("inklite");
        Path now = home.resolve("inkipite");
        if (!Files.isDirectory(old)) {
            return;
        }
        try {
            Files.createDirectories(now);
            for (String name : MOVED) {
                Path from = old.resolve(name);
                Path to = now.resolve(name);
                if (Files.exists(from) && !Files.exists(to)) {
                    Files.move(from, to);
                }
            }
            // the database file carried the old name too
            Path data = now.resolve("data");
            for (String end : List.of(".mv.db", ".trace.db")) {
                Path from = data.resolve("inklite" + end);
                Path to = data.resolve("inkipite" + end);
                if (Files.exists(from) && !Files.exists(to)) {
                    Files.move(from, to);
                }
            }
        } catch (IOException e) {
            // nothing is lost: the old folder stays where it was and can be moved by hand
            System.err.println("Inkipite: ~/inklite could not be moved to ~/inkipite: " + e.getMessage());
        }
    }
}
