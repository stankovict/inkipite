package com.inkipite.project;

import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/projects")
public class ProjectController {

    private final ProjectService service;

    public ProjectController(ProjectService service) {
        this.service = service;
    }

    @GetMapping
    public List<ProjectResponse> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ProjectResponse findById(@PathVariable UUID id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse create(@Valid @RequestBody ProjectRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    public ProjectResponse update(@PathVariable UUID id,
                                  @Valid @RequestBody ProjectRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }

    @PostMapping(path = "/{id}/cover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProjectResponse uploadCover(@PathVariable UUID id,
                                       @RequestParam("file") MultipartFile file) {
        return service.uploadCover(id, file);
    }

    @GetMapping("/{id}/cover")
    public ResponseEntity<Resource> cover(@PathVariable UUID id) {
        StoredImage image = service.getCover(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .cacheControl(CacheControl.noCache())
                .body(image.resource());
    }

    @DeleteMapping("/{id}/cover")
    public ProjectResponse deleteCover(@PathVariable UUID id) {
        return service.deleteCover(id);
    }

    @PostMapping(path = "/{id}/map", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProjectResponse uploadMap(@PathVariable UUID id,
                                     @RequestParam("file") MultipartFile file) {
        return service.uploadMap(id, file);
    }

    @GetMapping("/{id}/map")
    public ResponseEntity<Resource> map(@PathVariable UUID id) {
        StoredImage image = service.getMap(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .cacheControl(CacheControl.noCache())
                .body(image.resource());
    }

    @DeleteMapping("/{id}/map")
    public ProjectResponse deleteMap(@PathVariable UUID id) {
        return service.deleteMap(id);
    }
}
