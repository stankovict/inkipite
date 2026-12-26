package com.inklite.world;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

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
}
