package com.inkipite.chronicle;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class ChronicleController {

    private final ChronicleService service;

    public ChronicleController(ChronicleService service) {
        this.service = service;
    }

    @GetMapping("/projects/{id}/eras")
    public List<EraDto> eras(@PathVariable UUID id) {
        return service.eras(id);
    }

    @PostMapping("/projects/{id}/eras")
    @ResponseStatus(HttpStatus.CREATED)
    public EraDto addEra(@PathVariable UUID id, @Valid @RequestBody EraRequest request) {
        return service.addEra(id, request);
    }

    @PutMapping("/projects/{id}/eras/order")
    public List<EraDto> reorderEras(@PathVariable UUID id, @Valid @RequestBody EraOrderRequest request) {
        return service.reorderEras(id, request.ids());
    }

    @PutMapping("/eras/{id}")
    public EraDto updateEra(@PathVariable UUID id, @Valid @RequestBody EraRequest request) {
        return service.updateEra(id, request);
    }

    @DeleteMapping("/eras/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteEra(@PathVariable UUID id) {
        service.deleteEra(id);
    }

    @GetMapping("/projects/{id}/events")
    public List<EventDto> events(@PathVariable UUID id) {
        return service.events(id);
    }

    @GetMapping("/projects/{id}/events/count")
    public long countEvents(@PathVariable UUID id) {
        return service.countEvents(id);
    }

    @PostMapping("/projects/{id}/events")
    @ResponseStatus(HttpStatus.CREATED)
    public EventDto addEvent(@PathVariable UUID id, @Valid @RequestBody EventRequest request) {
        return service.addEvent(id, request);
    }

    @PutMapping("/events/{id}")
    public EventDto updateEvent(@PathVariable UUID id, @Valid @RequestBody EventRequest request) {
        return service.updateEvent(id, request);
    }

    @DeleteMapping("/events/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteEvent(@PathVariable UUID id) {
        service.deleteEvent(id);
    }

    @GetMapping("/entities/{id}/events")
    public List<EventDto> eventsOfEntity(@PathVariable UUID id) {
        return service.eventsOfEntity(id);
    }
}
