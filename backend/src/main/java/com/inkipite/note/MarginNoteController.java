package com.inkipite.note;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class MarginNoteController {

    private final MarginNoteService service;

    public MarginNoteController(MarginNoteService service) {
        this.service = service;
    }

    @GetMapping("/entities/{id}/notes")
    public List<NoteDto> forEntity(@PathVariable UUID id) {
        return service.forEntity(id);
    }

    @PostMapping("/entities/{id}/notes")
    @ResponseStatus(HttpStatus.CREATED)
    public NoteDto addToEntity(@PathVariable UUID id, @Valid @RequestBody NoteRequest request) {
        return service.addToEntity(id, request.text(), request.createdAt());
    }

    @GetMapping("/projects/{id}/notes")
    public List<NoteDto> forBook(@PathVariable UUID id) {
        return service.forBook(id);
    }

    @GetMapping("/projects/{id}/notes/all")
    public List<BookNoteDto> allInBook(@PathVariable UUID id) {
        return service.allInBook(id);
    }

    @PostMapping("/projects/{id}/notes")
    @ResponseStatus(HttpStatus.CREATED)
    public NoteDto addToBook(@PathVariable UUID id, @Valid @RequestBody NoteRequest request) {
        return service.addToBook(id, request.text(), request.createdAt());
    }

    @PutMapping("/notes/{id}")
    public NoteDto update(@PathVariable UUID id, @Valid @RequestBody NoteRequest request) {
        return service.update(id, request.text());
    }

    @DeleteMapping("/notes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }
}
