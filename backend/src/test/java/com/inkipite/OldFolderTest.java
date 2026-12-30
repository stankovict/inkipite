package com.inkipite;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class OldFolderTest {

    @TempDir
    Path home;

    @Test
    void movesTheBooksOfInkLiteToTheNewFolder() throws Exception {
        Path old = home.resolve("inklite");
        Files.createDirectories(old.resolve("data"));
        Files.writeString(old.resolve("data/inklite.mv.db"), "db");
        Files.createDirectories(old.resolve("media"));
        Files.createDirectories(old.resolve("app"));

        OldFolder.moveIn(home);

        assertThat(home.resolve("inkipite/data/inkipite.mv.db")).hasContent("db");
        assertThat(home.resolve("inkipite/media")).isDirectory();
        // the old program stays where its installer put it
        assertThat(old.resolve("app")).isDirectory();
    }

    @Test
    void leavesTheNewFolderAloneWhenItAlreadyHasData() throws Exception {
        Files.createDirectories(home.resolve("inklite/data"));
        Files.writeString(home.resolve("inklite/data/inklite.mv.db"), "old");
        Files.createDirectories(home.resolve("inkipite/data"));
        Files.writeString(home.resolve("inkipite/data/inkipite.mv.db"), "new");

        OldFolder.moveIn(home);

        assertThat(home.resolve("inkipite/data/inkipite.mv.db")).hasContent("new");
        assertThat(home.resolve("inklite/data/inklite.mv.db")).hasContent("old");
    }

    @Test
    void doesNothingWithoutAnOldFolder() {
        OldFolder.moveIn(home);
        assertThat(home.resolve("inkipite")).doesNotExist();
    }
}
