package com.inkipite.backup;

import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;

import java.io.IOException;
import java.io.UncheckedIOException;

import java.util.List;

@RestController
@RequestMapping("/api/v1/backups")
public class BackupController {

    private final BackupService service;

    public BackupController(BackupService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BackupInfo create() {
        return service.create();
    }

    @GetMapping
    public List<BackupInfo> list() {
        return service.list();
    }

    @GetMapping("/{fileName}")
    public ResponseEntity<Resource> download(@PathVariable String fileName) {
        Resource file = service.load(fileName);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(fileName).build().toString())
                .body(file);
    }

    /** answers with the copy of the state just before, so the page can say where it went */
    @PostMapping("/{fileName}/restore")
    public BackupInfo restore(@PathVariable String fileName) {
        return service.restore(fileName);
    }

    /**
     * A copy from elsewhere, sent as the raw zip rather than a form upload: a copy with many
     * pictures is easily larger than the 20 MB limit that guards picture uploads.
     */
    @PostMapping(path = "/restore", consumes = "application/zip")
    public BackupInfo restoreUpload(HttpServletRequest request) {
        try {
            return service.restoreUpload(request.getInputStream());
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read the uploaded copy", e);
        }
    }
}
