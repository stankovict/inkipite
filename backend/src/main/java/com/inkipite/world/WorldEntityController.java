package com.inkipite.world;

import com.inkipite.project.StoredImage;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class WorldEntityController {

    private final WorldEntityService service;

    public WorldEntityController(WorldEntityService service) {
        this.service = service;
    }

    /** e.g. GET /api/v1/projects/{id}/entities?type=SPECIES&type=PEOPLE */
    @GetMapping("/projects/{projectId}/entities")
    public List<WorldEntitySummary> findAll(@PathVariable UUID projectId,
                                            @RequestParam(name = "type", required = false) List<EntityType> types) {
        return service.findAll(projectId, types);
    }

    /** every entry of a book in full (facts, pictures), for the printed book */
    @GetMapping("/projects/{projectId}/entities/full")
    public List<WorldEntityResponse> findAllFull(@PathVariable UUID projectId) {
        return service.findAllFull(projectId);
    }

    @GetMapping("/projects/{projectId}/entities/counts")
    public Map<EntityType, Long> counts(@PathVariable UUID projectId) {
        return service.countByType(projectId);
    }

    @PostMapping("/projects/{projectId}/entities")
    @ResponseStatus(HttpStatus.CREATED)
    public WorldEntityResponse create(@PathVariable UUID projectId,
                                      @Valid @RequestBody WorldEntityRequest request) {
        return service.create(projectId, request);
    }

    @GetMapping("/entities/{id}")
    public WorldEntityResponse findById(@PathVariable UUID id) {
        return service.findById(id);
    }

    @PutMapping("/entities/{id}")
    public WorldEntityResponse update(@PathVariable UUID id,
                                      @Valid @RequestBody WorldEntityRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/entities/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }

    // ---------- portrait ----------

    @PostMapping(path = "/entities/{id}/portrait", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public WorldEntityResponse uploadPortrait(@PathVariable UUID id,
                                              @RequestParam("file") MultipartFile file,
                                              @RequestParam(name = "original", required = false) MultipartFile original) {
        return service.uploadPortrait(id, file, original);
    }

    @GetMapping("/entities/{id}/portrait")
    public ResponseEntity<Resource> portrait(@PathVariable UUID id) {
        return image(service.getPortrait(id));
    }

    @GetMapping("/entities/{id}/portrait/original")
    public ResponseEntity<Resource> portraitOriginal(@PathVariable UUID id) {
        return image(service.getPortraitOriginal(id));
    }

    @DeleteMapping("/entities/{id}/portrait")
    public WorldEntityResponse deletePortrait(@PathVariable UUID id) {
        return service.deletePortrait(id);
    }

    // ---------- other pictures ----------

    @PostMapping(path = "/entities/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public WorldEntityResponse addImage(@PathVariable UUID id,
                                        @RequestParam("file") MultipartFile file,
                                        @RequestParam(name = "caption", required = false) String caption) {
        return service.addImage(id, file, caption);
    }

    @GetMapping("/images/{imageId}")
    public ResponseEntity<Resource> imageFile(@PathVariable UUID imageId) {
        return image(service.getImage(imageId));
    }

    @PutMapping("/images/{imageId}")
    public WorldEntityResponse changeCaption(@PathVariable UUID imageId,
                                             @Valid @RequestBody CaptionRequest request) {
        return service.changeCaption(imageId, request.caption());
    }

    @DeleteMapping("/images/{imageId}")
    public WorldEntityResponse deleteImage(@PathVariable UUID imageId) {
        return service.deleteImage(imageId);
    }

    private static ResponseEntity<Resource> image(StoredImage image) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .cacheControl(CacheControl.noCache())
                .body(image.resource());
    }
}
