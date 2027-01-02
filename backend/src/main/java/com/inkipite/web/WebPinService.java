package com.inkipite.web;

import com.inkipite.project.ProjectRepository;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.world.WorldEntity;
import com.inkipite.world.WorldEntityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** the layout of the web of characters: read whole, and written whole after a drag */
@Service
public class WebPinService {

    private final WebPinRepository repository;
    private final WorldEntityRepository entities;
    private final ProjectRepository projects;

    public WebPinService(WebPinRepository repository, WorldEntityRepository entities, ProjectRepository projects) {
        this.repository = repository;
        this.entities = entities;
        this.projects = projects;
    }

    public List<WebPinDto> forBook(UUID projectId) {
        requireProject(projectId);
        return repository.findByProjectId(projectId).stream().map(p -> new WebPinDto(p.getEntityId(), p.getX(), p.getY())).toList();
    }

    /**
     * the whole layout at once. A place for an entry that is not (or no longer) in this book is left out rather
     * than failing the rest: an old layout brought over from the browser can hold a character deleted long ago,
     * and refusing it would mean that book's layout is never saved again.
     */
    @Transactional
    public List<WebPinDto> replace(UUID projectId, List<WebPinDto> pins) {
        requireProject(projectId);
        Set<UUID> inBook = entities.findByProjectIdOrderByNameAsc(projectId).stream()
                .map(WorldEntity::getId).collect(Collectors.toSet());
        // one place per entry; a list that names an entry twice keeps the last, as a drag would
        Map<UUID, WebPinDto> kept = new LinkedHashMap<>();
        pins.stream()
                .filter(p -> p.entityId() != null && inBook.contains(p.entityId()))
                .filter(p -> Double.isFinite(p.x()) && Double.isFinite(p.y()))
                .forEach(p -> kept.put(p.entityId(), p));
        repository.deleteByProjectId(projectId);
        repository.saveAll(kept.values().stream().map(p -> new WebPin(p.entityId(), projectId, p.x(), p.y())).toList());
        return forBook(projectId);
    }

    private void requireProject(UUID projectId) {
        if (!projects.existsById(projectId)) {
            throw new NotFoundException("Project not found: " + projectId);
        }
    }
}
