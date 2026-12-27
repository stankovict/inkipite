package com.inklite.backup;

import com.inklite.shared.exception.BadRequestException;
import com.inklite.shared.exception.NotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Makes a single zip with everything: a consistent copy of the database
 * (H2's own BACKUP command, safe while the app is running) and all pictures.
 */
@Service
public class BackupService {

    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");
    private static final String PREFIX = "inklite-";

    private final JdbcTemplate jdbc;
    private final Path backupDir;
    private final Path mediaDir;
    private final int toKeep;

    public BackupService(JdbcTemplate jdbc,
                         @Value("${inklite.backup-dir}") String backupDir,
                         @Value("${inklite.media-dir}") String mediaDir,
                         @Value("${inklite.backups-to-keep:10}") int toKeep) {
        this.jdbc = jdbc;
        this.backupDir = Path.of(backupDir).toAbsolutePath().normalize();
        this.mediaDir = Path.of(mediaDir).toAbsolutePath().normalize();
        this.toKeep = Math.max(1, toKeep);
    }

    public synchronized BackupInfo create() {
        try {
            Files.createDirectories(backupDir);
            String stamp = LocalDateTime.now().format(STAMP);
            Path databaseCopy = backupDir.resolve("database-" + stamp + ".tmp.zip");
            Path target = backupDir.resolve(PREFIX + stamp + ".zip");

            // H2 writes a consistent copy of the open database into its own zip
            jdbc.execute("BACKUP TO '" + databaseCopy.toString().replace("'", "''") + "'");

            try (ZipOutputStream zip = new ZipOutputStream(Files.newOutputStream(target))) {
                addFile(zip, databaseCopy, "database.zip");
                if (Files.isDirectory(mediaDir)) {
                    try (Stream<Path> files = Files.walk(mediaDir)) {
                        for (Path file : files.filter(Files::isRegularFile).toList()) {
                            addFile(zip, file, "media/" + mediaDir.relativize(file).toString().replace('\\', '/'));
                        }
                    }
                }
            } finally {
                Files.deleteIfExists(databaseCopy);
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
        Path file = backupDir.resolve(fileName).normalize();
        if (!file.startsWith(backupDir) || !isBackup(file)) {
            throw new BadRequestException("Not a backup file: " + fileName);
        }
        if (!Files.isRegularFile(file)) {
            throw new NotFoundException("Backup not found: " + fileName);
        }
        return new FileSystemResource(file);
    }

    /** true if the newest copy is older than the given number of hours (or there is none) */
    public boolean olderThanHours(long hours) {
        List<BackupInfo> backups = list();
        return backups.isEmpty() || backups.getFirst().createdAt().isBefore(LocalDateTime.now().minusHours(hours));
    }

    private void removeOld() throws IOException {
        List<BackupInfo> backups = list();
        for (BackupInfo old : backups.subList(Math.min(toKeep, backups.size()), backups.size())) {
            Files.deleteIfExists(backupDir.resolve(old.fileName()));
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

    private static void addFile(ZipOutputStream zip, Path file, String name) throws IOException {
        zip.putNextEntry(new ZipEntry(name));
        Files.copy(file, (OutputStream) zip);
        zip.closeEntry();
    }
}
