package com.inkipite.map;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class MapMarkerController {

    private final MapMarkerService service;

    public MapMarkerController(MapMarkerService service) {
        this.service = service;
    }

    @GetMapping("/projects/{id}/markers")
    public List<MarkerDto> forBook(@PathVariable UUID id) {
        return service.forBook(id);
    }

    @PostMapping("/projects/{id}/markers")
    @ResponseStatus(HttpStatus.CREATED)
    public MarkerDto create(@PathVariable UUID id, @Valid @RequestBody MarkerRequest request) {
        return service.create(id, request);
    }

    @PutMapping("/markers/{id}")
    public MarkerDto move(@PathVariable UUID id, @Valid @RequestBody MarkerRequest request) {
        return service.move(id, request);
    }

    @DeleteMapping("/markers/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }
}
