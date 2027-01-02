package com.inkipite.shared.media;

import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.shared.exception.NotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.stream.Stream;

/**
 * Keeps uploaded files on disk under inkipite.media-dir (default ~/inkipite/media).
 * The database stores only the path relative to that folder, e.g. "covers/<id>.jpg".
 */
@Service
public class MediaStorage {

    private static final Logger log = LoggerFactory.getLogger(MediaStorage.class);

    private static final Map<String, String> EXTENSION_BY_TYPE = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp",
            "image/gif", ".gif"
    );

    private static final Map<String, String> TYPE_BY_EXTENSION = Map.of(
            ".jpg", "image/jpeg",
            ".png", "image/png",
            ".webp", "image/webp",
            ".gif", "image/gif"
    );

    private final Path root;

    public MediaStorage(@Value("${inkipite.media-dir}") String mediaDir) {
        this.root = Path.of(mediaDir).toAbsolutePath().normalize();
    }

    public String saveImage(MultipartFile file, String folder, String baseName) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("No file was uploaded");
        }
        String extension = EXTENSION_BY_TYPE.get(file.getContentType());
        if (extension == null) {
            throw new BadRequestException("Only JPG, PNG, WEBP or GIF images are allowed");
        }

        String relativePath = folder + "/" + baseName + extension;
        Path target = resolve(relativePath);
        Path temporary = null;
        try {
            Files.createDirectories(target.getParent());
            // written next to the old picture first, so a failed upload leaves the old one whole
            temporary = Files.createTempFile(target.getParent(), ".upload-", ".part");
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, temporary, StandardCopyOption.REPLACE_EXISTING);
            }
            SafeFiles.replace(temporary, target);
        } catch (IOException e) {
            SafeFiles.deleteQuietly(temporary);
            throw new UncheckedIOException("Could not save file " + relativePath, e);
        }
        return relativePath;
    }

    /** the stored picture named baseName in a folder, whatever its extension, or null if there is none */
    public String find(String folder, String baseName) {
        for (String extension : EXTENSION_BY_TYPE.values()) {
            String relativePath = folder + "/" + baseName + extension;
            if (Files.isRegularFile(resolve(relativePath))) {
                return relativePath;
            }
        }
        return null;
    }

    public Resource load(String relativePath) {
        Path path = resolve(relativePath);
        if (!Files.isRegularFile(path)) {
            throw new NotFoundException("File not found: " + relativePath);
        }
        return new FileSystemResource(path);
    }

    public String contentType(String relativePath) {
        int dot = relativePath.lastIndexOf('.');
        String extension = dot >= 0 ? relativePath.substring(dot).toLowerCase() : "";
        return TYPE_BY_EXTENSION.getOrDefault(extension, "application/octet-stream");
    }

    public void delete(String relativePath) {
        try {
            Files.deleteIfExists(resolve(relativePath));
        } catch (IOException e) {
            throw new UncheckedIOException("Could not delete file " + relativePath, e);
        }
    }

    /**
     * Removes the file once the database change that stops pointing to it is saved.
     * If that change fails and is rolled back, the picture is still there for the row that remains.
     * Outside a transaction the file is removed at once.
     */
    public void deleteAfterCommit(String relativePath) {
        Path path = resolve(relativePath);
        afterCommit(() -> {
            try {
                Files.deleteIfExists(path);
            } catch (IOException e) {
                // the data is already saved; a leftover picture only takes some space
                log.warn("Could not delete file {}", relativePath, e);
            }
        });
    }

    /**
     * Removes a folder (an entry's pictures) once the change is saved, but only if it is empty by then.
     * Call it after deleteAfterCommit for its files: the steps run in the order they were asked for.
     */
    public void deleteFolderAfterCommit(String relativeFolder) {
        Path folder = resolve(relativeFolder);
        afterCommit(() -> {
            try {
                if (Files.isDirectory(folder)) {
                    try (Stream<Path> inside = Files.list(folder)) {
                        if (inside.findAny().isPresent()) {
                            return;
                        }
                    }
                    Files.deleteIfExists(folder);
                }
            } catch (IOException e) {
                log.warn("Could not delete folder {}", relativeFolder, e);
            }
        });
    }

    /** runs the step after a successful commit, or right away when there is no transaction */
    private static void afterCommit(Runnable step) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            step.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                step.run();
            }
        });
    }

    private Path resolve(String relativePath) {
        Path path = root.resolve(relativePath).normalize();
        if (!path.startsWith(root)) {
            throw new BadRequestException("Invalid file path");
        }
        return path;
    }
}
