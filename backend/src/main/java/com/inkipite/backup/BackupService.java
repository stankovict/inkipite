package com.inkipite.backup;

import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.shared.media.SafeFiles;
import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.IsoFields;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipException;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Makes a single zip with everything: a consistent copy of the database
 * (H2's own BACKUP command, safe while the app is running), the same database as plain SQL,
 * and all pictures.
 * database.zip is the quick way back, but only the same H2 version can open it;
 * database.sql can be read by any H2 version, so a backup still works after an upgrade.
 *
 * Restoring uses database.sql for the same reason, and first makes a fresh copy of the current state,
 * so a restore can itself be undone.
 */
@Service
public class BackupService {

    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");
    private static final String PREFIX = "inkipite-";

    private final JdbcTemplate jdbc;
    private final Flyway flyway;
    private final Path backupDir;
    private final Path mediaDir;
    private final int toKeep;
    private final int weeklyToKeep;

    public BackupService(JdbcTemplate jdbc,
                         Flyway flyway,
                         @Value("${inkipite.backup-dir}") String backupDir,
                         @Value("${inkipite.media-dir}") String mediaDir,
                         @Value("${inkipite.backups-to-keep:10}") int toKeep,
                         @Value("${inkipite.weekly-backups-to-keep:8}") int weeklyToKeep) {
        this.jdbc = jdbc;
        this.flyway = flyway;
        this.backupDir = Path.of(backupDir).toAbsolutePath().normalize();
        this.mediaDir = Path.of(mediaDir).toAbsolutePath().normalize();
        this.toKeep = Math.max(1, toKeep);
        this.weeklyToKeep = Math.max(0, weeklyToKeep);
    }

    public synchronized BackupInfo create() {
        try {
            Files.createDirectories(backupDir);
            String stamp = LocalDateTime.now().format(STAMP);
            // two copies in the same second (a restore makes one right away) must not share a name;
            // "_2" sorts after the plain name, so the second one still counts as the newer
            for (int n = 2; Files.exists(backupDir.resolve(PREFIX + stamp + ".zip")); n++) {
                stamp = LocalDateTime.now().format(STAMP) + "_" + n;
            }
            Path databaseCopy = backupDir.resolve("database-" + stamp + ".tmp.zip");
            Path sqlCopy = backupDir.resolve("database-" + stamp + ".tmp.sql");
            Path target = backupDir.resolve(PREFIX + stamp + ".zip");
            // the zip gets its real name only when it is complete; a half-written one must never
            // look like a backup (it would also count as "fresh" and stop the daily copy)
            Path partial = backupDir.resolve(PREFIX + stamp + ".zip.part");
            removeLeftovers();

            try {
                // H2 writes a consistent copy of the open database into its own zip
                jdbc.execute("BACKUP TO " + sqlString(databaseCopy));
                // and the same data as SQL statements, readable by any H2 version
                jdbc.execute("SCRIPT TO " + sqlString(sqlCopy) + " CHARSET 'UTF-8'");

                try (ZipOutputStream zip = new ZipOutputStream(Files.newOutputStream(partial))) {
                    addFile(zip, databaseCopy, "database.zip");
                    addFile(zip, sqlCopy, "database.sql");
                    if (Files.isDirectory(mediaDir)) {
                        try (Stream<Path> files = Files.walk(mediaDir)) {
                            for (Path file : files.filter(Files::isRegularFile).toList()) {
                                addFile(zip, file, "media/" + mediaDir.relativize(file).toString().replace('\\', '/'));
                            }
                        }
                    }
                }
                SafeFiles.replace(partial, target);
            } finally {
                SafeFiles.deleteQuietly(databaseCopy);
                SafeFiles.deleteQuietly(sqlCopy);
                SafeFiles.deleteQuietly(partial);
            }

            removeOld();
            log.info("Backup written to {}", target);
            return info(target);
        } catch (IOException e) {
            throw new UncheckedIOException("Backup failed", e);
        }
    }

    public List<BackupInfo> list() {
        if (!Files.isDirectory(backupDir)) {
            return List.of();
        }
        try (Stream<Path> files = Files.list(backupDir)) {
            return files.filter(this::isBackup)
                    .sorted(Comparator.comparing(Path::getFileName).reversed())
                    .map(this::info)
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException("Could not list backups", e);
        }
    }

    public Resource load(String fileName) {
        return new FileSystemResource(backupFile(fileName));
    }

    /**
     * Brings every book back to how it was in the given copy. Returns the copy of the state
     * just before, made first, so the restore can be undone.
     */
    public synchronized BackupInfo restore(String fileName) {
        return restoreFrom(backupFile(fileName));
    }

    /** the same, from a copy brought from elsewhere (another computer, a USB stick) */
    public synchronized BackupInfo restoreUpload(InputStream upload) {
        try {
            Files.createDirectories(backupDir);
            // .zip.part, so a copy cut short is cleaned up like an unfinished backup
            Path uploaded = backupDir.resolve("upload-" + LocalDateTime.now().format(STAMP) + ".zip.part");
            try {
                Files.copy(upload, uploaded, StandardCopyOption.REPLACE_EXISTING);
                return restoreFrom(uploaded);
            } finally {
                SafeFiles.deleteQuietly(uploaded);
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read the uploaded copy", e);
        }
    }

    private BackupInfo restoreFrom(Path zipFile) {
        Path staging = mediaDir.resolveSibling("restore-staging");
        Path stagedMedia = staging.resolve("media");
        Path stagedSql = staging.resolve("database.sql");
        BackupInfo before = null;
        try {
            deleteTree(staging);
            Files.createDirectories(stagedMedia);
            // unpacked before the safety copy is made: making it may rotate out the very copy being restored
            unpack(zipFile, stagedSql, stagedMedia);
            // only what Inkipite itself writes into a copy may run; checked before anything changes
            SafeScript.check(Files.readString(stagedSql, StandardCharsets.UTF_8));

            before = create();
            try {
                loadDatabase(stagedSql);
            } catch (RuntimeException e) {
                log.warn("Restore failed, putting back the state from {}", before.fileName(), e);
                putBack(before);
                throw new BadRequestException("This copy could not be restored; nothing was changed");
            }
            replaceMedia(stagedMedia);
            log.info("Restored from {}; the state before is in {}", zipFile.getFileName(), before.fileName());
            return before;
        } catch (IOException e) {
            // once the safety copy exists, the pictures may be half swapped; the person needs its name
            if (before != null) {
                log.error("Restore failed after the safety copy {} was made", before.fileName(), e);
                throw new RestoreFailedException(before.fileName(), e);
            }
            throw new UncheckedIOException("Restore failed", e);
        } finally {
            deleteTreeQuietly(staging);
        }
    }

    /** database.sql to one file, media/ to a folder (or skipped if null); anything else in the zip is ignored */
    private static void unpack(Path zipFile, Path sqlTarget, Path mediaTarget) throws IOException {
        boolean foundSql = false;
        try (ZipInputStream zip = new ZipInputStream(Files.newInputStream(zipFile))) {
            for (ZipEntry entry; (entry = zip.getNextEntry()) != null; ) {
                String name = entry.getName().replace('\\', '/');
                if (entry.isDirectory()) {
                    continue;
                }
                if (name.equals("database.sql")) {
                    Files.copy(zip, sqlTarget, StandardCopyOption.REPLACE_EXISTING);
                    foundSql = true;
                } else if (mediaTarget != null && name.startsWith("media/")) {
                    Path target = mediaTarget.resolve(name.substring("media/".length())).normalize();
                    // a crafted name like media/../../x must never write outside the folder
                    if (!target.startsWith(mediaTarget)) {
                        throw new BadRequestException("Not a valid Inkipite copy");
                    }
                    Files.createDirectories(target.getParent());
                    Files.copy(zip, target, StandardCopyOption.REPLACE_EXISTING);
                }
            }
        } catch (ZipException e) {
            throw new BadRequestException("Not a valid Inkipite copy");
        }
        if (!foundSql) {
            throw new BadRequestException("Not a valid Inkipite copy");
        }
    }

    /**
     * Empties the database and runs the copy's SQL; Flyway then brings an older copy up to the
     * current tables, and refuses a copy made by a newer Inkipite than this one.
     */
    private void loadDatabase(Path sql) {
        jdbc.execute("DROP ALL OBJECTS");
        jdbc.execute("RUNSCRIPT FROM " + sqlString(sql) + " CHARSET 'UTF-8'");
        flyway.migrate();
    }

    /** after a failed restore: the database as it was just before, from the safety copy */
    private void putBack(BackupInfo before) {
        Path sql = mediaDir.resolveSibling("restore-putback.sql");
        try {
            unpack(backupDir.resolve(before.fileName()), sql, null);
            loadDatabase(sql);
        } catch (IOException | RuntimeException e) {
            // very unlikely, but then the safety copy is the way back, so the message names it
            log.error("Could not put back the state from {}", before.fileName(), e);
            throw new RestoreFailedException(before.fileName(), e);
        } finally {
            SafeFiles.deleteQuietly(sql);
        }
    }

    /** swaps the pictures folder for the restored one; the old folder is removed only after the swap */
    private void replaceMedia(Path restored) throws IOException {
        Path old = mediaDir.resolveSibling("media-before-restore");
        deleteTree(old);
        if (Files.exists(mediaDir)) {
            Files.move(mediaDir, old);
        }
        Files.move(restored, mediaDir);
        deleteTreeQuietly(old);
    }

    private Path backupFile(String fileName) {
        Path file = backupDir.resolve(fileName).normalize();
        if (!file.startsWith(backupDir) || !isBackup(file)) {
            throw new BadRequestException("Not a backup file: " + fileName);
        }
        if (!Files.isRegularFile(file)) {
            throw new NotFoundException("Backup not found: " + fileName);
        }
        return file;
    }

    private static void deleteTree(Path root) throws IOException {
        if (!Files.exists(root)) {
            return;
        }
        try (Stream<Path> files = Files.walk(root)) {
            for (Path file : files.sorted(Comparator.reverseOrder()).toList()) {
                Files.delete(file);
            }
        }
    }

    private static void deleteTreeQuietly(Path root) {
        try {
            deleteTree(root);
        } catch (IOException e) {
            log.warn("Could not remove {}", root, e);
        }
    }

    /** true if the newest copy is older than the given number of hours (or there is none) */
    public boolean olderThanHours(long hours) {
        List<BackupInfo> backups = list();
        return backups.isEmpty() || backups.getFirst().createdAt().isBefore(LocalDateTime.now().minusHours(hours));
    }

    private void removeOld() throws IOException {
        List<BackupInfo> backups = list();
        Set<String> keep = toKeep(backups, toKeep, weeklyToKeep);
        for (BackupInfo backup : backups) {
            if (!keep.contains(backup.fileName())) {
                Files.deleteIfExists(backupDir.resolve(backup.fileName()));
            }
        }
    }

    /**
     * Which copies stay: the newest ones, and also the newest copy of each of the last few weeks
     * that have one. Ten restarts in one day would otherwise push out every older copy, and a
     * mistake noticed two weeks later could no longer be undone.
     *
     * @param newestFirst every backup, newest first (as list() gives them)
     */
    static Set<String> toKeep(List<BackupInfo> newestFirst, int recent, int weekly) {
        Set<String> keep = new HashSet<>();
        newestFirst.stream().limit(recent).forEach(backup -> keep.add(backup.fileName()));
        Set<String> weeksKept = new HashSet<>();
        for (BackupInfo backup : newestFirst) {
            if (weeksKept.size() >= weekly) {
                break;
            }
            LocalDateTime made = backup.createdAt();
            String week = made.get(IsoFields.WEEK_BASED_YEAR) + "-" + made.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);
            // the first copy met for a week is its newest one
            if (weeksKept.add(week)) {
                keep.add(backup.fileName());
            }
        }
        return keep;
    }

    /** temporary files of a backup that was cut short (the app was stopped, the disk was full) */
    private void removeLeftovers() throws IOException {
        try (Stream<Path> files = Files.list(backupDir)) {
            for (Path file : files.toList()) {
                String name = file.getFileName().toString();
                if (name.endsWith(".zip.part") || (name.startsWith("database-") && name.contains(".tmp."))) {
                    SafeFiles.deleteQuietly(file);
                }
            }
        }
    }

    private boolean isBackup(Path file) {
        String name = file.getFileName().toString();
        return name.startsWith(PREFIX) && name.endsWith(".zip");
    }

    private BackupInfo info(Path file) {
        try {
            LocalDateTime created = LocalDateTime.ofInstant(Files.getLastModifiedTime(file).toInstant(), ZoneId.systemDefault());
            return new BackupInfo(file.getFileName().toString(), backupDir.toString(), Files.size(file), created);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** a file path as an SQL string literal ('' stands for a quote inside it) */
    private static String sqlString(Path path) {
        return "'" + path.toString().replace("'", "''") + "'";
    }

    private static void addFile(ZipOutputStream zip, Path file, String name) throws IOException {
        zip.putNextEntry(new ZipEntry(name));
        Files.copy(file, (OutputStream) zip);
        zip.closeEntry();
    }
}
