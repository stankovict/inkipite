package com.inklite.shared.media;

import com.inklite.shared.exception.BadRequestException;
import com.inklite.shared.exception.NotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;

/**
 * Keeps uploaded files on disk under inklite.media-dir (default ~/inklite/media).
 * The database stores only the path relative to that folder, e.g. "covers/<id>.jpg".
 */
@Service
public class MediaStorage {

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

    public MediaStorage(@Value("${inklite.media-dir}") String mediaDir) {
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
        try {
            Files.createDirectories(target.getParent());
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Could not save file " + relativePath, e);
        }
        return relativePath;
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

    private Path resolve(String relativePath) {
        Path path = root.resolve(relativePath).normalize();
        if (!path.startsWith(root)) {
            throw new BadRequestException("Invalid file path");
        }
        return path;
    }
}
