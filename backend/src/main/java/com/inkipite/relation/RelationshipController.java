package com.inkipite.relation;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class RelationshipController {

    private final RelationshipService service;

    public RelationshipController(RelationshipService service) {
        this.service = service;
    }

    @GetMapping("/entities/{id}/relations")
    public List<RelationView> forEntity(@PathVariable UUID id) {
        return service.forEntity(id);
    }

    @PostMapping("/entities/{id}/relations")
    @ResponseStatus(HttpStatus.CREATED)
    public List<RelationView> create(@PathVariable UUID id, @Valid @RequestBody RelationRequest request) {
        return service.create(id, request);
    }

    @GetMapping("/projects/{projectId}/relations")
    public List<BookRelation> forProject(@PathVariable UUID projectId) {
        return service.forProject(projectId);
    }

    @DeleteMapping("/relations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }
}
