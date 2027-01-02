package com.inkipite.note;

import com.inkipite.project.ProjectRepository;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.world.WorldEntity;
import com.inkipite.world.WorldEntityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class MarginNoteService {

    private final MarginNoteRepository repository;
    private final WorldEntityRepository entityRepository;
    private final ProjectRepository projectRepository;

    public MarginNoteService(MarginNoteRepository repository,
                             WorldEntityRepository entityRepository,
                             ProjectRepository projectRepository) {
        this.repository = repository;
        this.entityRepository = entityRepository;
        this.projectRepository = projectRepository;
    }

    public List<NoteDto> forEntity(UUID entityId) {
        requireEntity(entityId);
        return repository.findByEntityIdOrderByCreatedAtAsc(entityId).stream().map(NoteDto::from).toList();
    }

    public List<NoteDto> forBook(UUID projectId) {
        requireProject(projectId);
        return repository.findByProjectIdAndEntityIdIsNullOrderByCreatedAtAsc(projectId).stream().map(NoteDto::from).toList();
    }

    /** every note in the book, for the chapter of margin notes: one read instead of one per entry */
    public List<BookNoteDto> allInBook(UUID projectId) {
        requireProject(projectId);
        return repository.findByProjectIdOrderByCreatedAtAsc(projectId).stream().map(BookNoteDto::from).toList();
    }

    @Transactional
    public NoteDto addToEntity(UUID entityId, String text) {
        return addToEntity(entityId, text, null);
    }

    @Transactional
    public NoteDto addToEntity(UUID entityId, String text, LocalDateTime writtenAt) {
        WorldEntity entity = requireEntity(entityId);
        return NoteDto.from(repository.save(new MarginNote(entity.getProjectId(), entityId, text.trim(), writtenAt)));
    }

    @Transactional
    public NoteDto addToBook(UUID projectId, String text) {
        return addToBook(projectId, text, null);
    }

    @Transactional
    public NoteDto addToBook(UUID projectId, String text, LocalDateTime writtenAt) {
        requireProject(projectId);
        return NoteDto.from(repository.save(new MarginNote(projectId, null, text.trim(), writtenAt)));
    }

    @Transactional
    public NoteDto update(UUID id, String text) {
        MarginNote note = getNote(id);
        note.changeText(text.trim());
        return NoteDto.from(repository.saveAndFlush(note));
    }

    @Transactional
    public void delete(UUID id) {
        repository.delete(getNote(id));
    }

    private WorldEntity requireEntity(UUID id) {
        return entityRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Entity not found: " + id));
    }

    private void requireProject(UUID id) {
        if (!projectRepository.existsById(id)) {
            throw new NotFoundException("Project not found: " + id);
        }
    }

    private MarginNote getNote(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Note not found: " + id));
    }
}
