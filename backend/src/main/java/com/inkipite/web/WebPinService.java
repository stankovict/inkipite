package com.inkipite.web;

import com.inkipite.project.ProjectRepository;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.world.WorldEntity;
import com.inkipite.world.WorldEntityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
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

    /** the whole layout at once; a place for an entry of another book is refused */
    @Transactional
    public List<WebPinDto> replace(UUID projectId, List<WebPinDto> pins) {
        requireProject(projectId);
        Set<UUID> inBook = entities.findByProjectIdOrderByNameAsc(projectId).stream()
                .map(WorldEntity::getId).collect(Collectors.toSet());
        for (WebPinDto pin : pins) {
            if (pin.entityId() == null || !inBook.contains(pin.entityId())
                    || !Double.isFinite(pin.x()) || !Double.isFinite(pin.y())) {
                throw new BadRequestException("A place in the web is for an entry of this book");
            }
        }
        repository.deleteByProjectId(projectId);
        repository.saveAll(pins.stream().map(p -> new WebPin(p.entityId(), projectId, p.x(), p.y())).toList());
        return forBook(projectId);
    }

    private void requireProject(UUID projectId) {
        if (!projects.existsById(projectId)) {
            throw new NotFoundException("Project not found: " + projectId);
        }
    }
}
